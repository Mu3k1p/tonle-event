// Dashboard reads and writes with the server key. Every query is scoped to the
// session's workspace; permission checks use lib/journal/workflow.ts.
import { journalDb, publicDb } from "@/lib/journal/db";
import { check } from "@/lib/journal/route";
import { serializeMedia, MEDIA_COLUMNS, type MediaRow } from "@/lib/journal/media-store";
import { slugify } from "@/lib/journal/slugs";
import type { JournalSession } from "@/lib/journal/session";
import { canViewDraft, JournalForbidden, type ArticleAccess, type ArticleStatus } from "@/lib/journal/workflow";

export type AccessRow = ArticleAccess & { id: string; title: string; isFeatured: boolean; isSelected: boolean; selectedOrder: number };

export async function getAccess(ws: string, id: string): Promise<AccessRow | null> {
  const row = check(await journalDb().from("articles")
    .select("id, title, status, created_by, is_featured, is_selected, selected_order, author:authors(user_id)")
    .eq("workspace_id", ws).eq("id", id).maybeSingle());
  if (!row) return null;
  const r = row as unknown as { id: string; title: string; status: ArticleStatus; created_by: string | null; is_featured: boolean;
    is_selected: boolean; selected_order: number; author: { user_id: string | null } | null };
  return { id: r.id, title: r.title, status: r.status, createdBy: r.created_by, authorUserId: r.author?.user_id ?? null,
    isFeatured: r.is_featured, isSelected: r.is_selected, selectedOrder: r.selected_order };
}

/** The signed-in person's author profile, created from their Telegram name on first use. */
export async function ensureMyAuthor(ws: string, userId: string): Promise<string> {
  const db = journalDb();
  const found = check(await db.from("authors").select("id").eq("workspace_id", ws).eq("user_id", userId).maybeSingle());
  if (found) return (found as { id: string }).id;
  const user = check(await publicDb().from("users").select("first_name, last_name, username").eq("id", userId).single()) as
    { first_name: string; last_name: string | null; username: string | null };
  const name = [user.first_name, user.last_name].filter(Boolean).join(" ").slice(0, 120) || "TONLE";
  const base = slugify(name) || slugify(user.username ?? "") || `author-${userId.slice(0, 8)}`;
  const taken = new Set(((check(await db.from("authors").select("slug").eq("workspace_id", ws).like("slug", `${base}%`)) ?? []) as { slug: string }[]).map((a) => a.slug));
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  const made = check(await db.from("authors").insert({ workspace_id: ws, user_id: userId, name, slug }).select("id").single()) as { id: string };
  return made.id;
}

export type ListFilters = { status?: string; category?: string; q?: string; sort?: string; page?: number; mine?: boolean };
const SORTS: Record<string, [string, boolean]> = {
  "-updated_at": ["updated_at", false], updated_at: ["updated_at", true],
  "-published_at": ["published_at", false], title: ["title", true], "-view_count": ["view_count", false]
};
export const PAGE_SIZE = 25;

export async function listArticles(session: JournalSession, f: ListFilters) {
  const db = journalDb();
  let q = db.from("articles")
    .select("id, title, slug, status, article_type, language, published_at, updated_at, view_count, is_featured, is_selected, created_by, " +
      "category:categories(id, name, slug), author:authors(id, name, user_id), cover:media!articles_cover_id_fkey(path, renditions, width, height, alt_text, id, original_name, file_type, size_bytes, caption, uploaded_by, created_at)",
      { count: "exact" })
    .eq("workspace_id", session.workspaceId);
  q = f.status ? q.eq("status", f.status) : q.neq("status", "trash");
  if (f.category) q = q.eq("category_id", f.category);
  if (f.q) q = q.ilike("title", `%${f.q.replace(/[%_\\]/g, " ")}%`);
  if (session.role === "author" || f.mine) {
    const mine = await ensureMyAuthor(session.workspaceId, session.userId);
    q = q.or(`created_by.eq.${session.userId},author_id.eq.${mine}`);
  }
  const [col, asc] = SORTS[f.sort ?? ""] ?? SORTS["-updated_at"];
  const page = Math.max(1, f.page ?? 1);
  const res = await q.order(col, { ascending: asc, nullsFirst: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  const rows = (check(res) ?? []) as unknown as Record<string, any>[]; // eslint-disable-line @typescript-eslint/no-explicit-any
  return {
    total: res.count ?? 0, page, pageSize: PAGE_SIZE,
    items: rows.map((r) => ({
      id: r.id, title: r.title, slug: r.slug, status: r.status, articleType: r.article_type, language: r.language,
      publishedAt: r.published_at, updatedAt: r.updated_at, viewCount: r.view_count, isFeatured: r.is_featured, isSelected: r.is_selected,
      category: r.category, author: r.author ? { id: r.author.id, name: r.author.name } : null,
      thumb: r.cover ? serializeMedia(r.cover as MediaRow).thumbUrl : null
    }))
  };
}

export async function statusCounts(session: JournalSession): Promise<Record<string, number>> {
  const db = journalDb();
  const statuses: ArticleStatus[] = ["draft", "in_review", "scheduled", "published", "archived", "trash"];
  const mine = session.role === "author" ? await ensureMyAuthor(session.workspaceId, session.userId) : null;
  const counts = await Promise.all(statuses.map(async (s) => {
    let q = db.from("articles").select("id", { count: "exact", head: true }).eq("workspace_id", session.workspaceId).eq("status", s);
    if (mine) q = q.or(`created_by.eq.${session.userId},author_id.eq.${mine}`);
    const { count } = await q;
    return [s, count ?? 0] as const;
  }));
  return Object.fromEntries(counts);
}

/** Everything the editor needs for one article, or null. Authors only see their own. */
export async function getEditable(session: JournalSession, id: string) {
  const access = await getAccess(session.workspaceId, id);
  if (!access) return null;
  if (!canViewDraft(session.role, access, session.userId)) throw new JournalForbidden();
  const db = journalDb();
  const [row, tags, refs, gallery, autosave] = await Promise.all([
    db.from("articles").select("*").eq("id", id).single(),
    db.from("article_tags").select("tag:tags(name)").eq("article_id", id),
    db.from("article_references").select("*").eq("article_id", id).order("display_order"),
    db.from("gallery_items").select(`caption, display_order, media:media(${MEDIA_COLUMNS})`).eq("article_id", id).order("display_order"),
    db.from("article_autosaves").select("payload, saved_at").eq("article_id", id).eq("user_id", session.userId).maybeSingle()
  ]);
  const a = check(row) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const mediaIds = [a.cover_id, a.social_image_id].filter(Boolean);
  const media = mediaIds.length ? (check(await db.from("media").select(MEDIA_COLUMNS).in("id", mediaIds)) as MediaRow[]) : [];
  const byId = new Map(media.map((m) => [m.id, serializeMedia(m)]));
  return {
    access,
    article: {
      articleId: a.id, title: a.title, slug: a.slug, excerpt: a.excerpt, articleType: a.article_type, language: a.language,
      categoryId: a.category_id, authorId: a.author_id, content: a.content, status: a.status, publishedAt: a.published_at,
      updatedAt: a.updated_at, viewCount: a.view_count,
      tags: ((check(tags) ?? []) as unknown as { tag: { name: string } }[]).map((t) => t.tag.name),
      coverId: a.cover_id, coverAlt: a.cover_alt, coverCaption: a.cover_caption,
      gallery: ((check(gallery) ?? []) as unknown as { caption: string; media: MediaRow }[]).map((g) => ({ mediaId: g.media.id, caption: g.caption, media: serializeMedia(g.media) })),
      references: ((check(refs) ?? []) as Record<string, any>[]).map((r) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
        title: r.title, sourceUrl: r.source_url, publisher: r.publisher, originalAuthor: r.original_author,
        publishedDate: r.published_date, accessedDate: r.accessed_date, sourceType: r.source_type, description: r.description
      })),
      isFeatured: a.is_featured, isSelected: a.is_selected, selectedOrder: a.selected_order,
      projectClient: a.project_client, projectClientApproved: a.project_client_approved, projectIndustry: a.project_industry,
      projectYear: a.project_year, projectDeliverables: a.project_deliverables,
      seoTitle: a.seo_title, seoDescription: a.seo_description, canonicalUrl: a.canonical_url,
      socialImageId: a.social_image_id, allowIndexing: a.allow_indexing
    },
    media: { cover: a.cover_id ? byId.get(a.cover_id) ?? null : null, social: a.social_image_id ? byId.get(a.social_image_id) ?? null : null },
    autosave: check(autosave) as { payload: Record<string, unknown>; saved_at: string } | null
  };
}

export async function editorOptions(ws: string) {
  const db = journalDb();
  const [cats, authors] = await Promise.all([
    db.from("categories").select("id, name, slug, is_active").eq("workspace_id", ws).order("display_order"),
    db.from("authors").select("id, name, user_id").eq("workspace_id", ws).order("name")
  ]);
  return { categories: check(cats) as { id: string; name: string; slug: string; is_active: boolean }[], authors: check(authors) as { id: string; name: string; user_id: string | null }[] };
}

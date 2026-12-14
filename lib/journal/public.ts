// Read-only queries for public pages. Uses the PUBLIC (anon) key on purpose:
// the database's row rules decide what is visible, so a bug here can never
// show a draft. Server only.
import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import { publicUrl, renditionPath, srcsetFor } from "@/lib/journal/media";

function anonDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  return createClient(url, key, { auth: { persistSession: false }, db: { schema: "journal" } });
}

export type Img = { src: string; thumb: string; srcset: string; width: number; height: number; alt: string };
export type Card = {
  id: string; slug: string; title: string; excerpt: string; language: "km" | "en"; articleType: string;
  publishedAt: string; readingMinutes: number; viewCount: number; isFeatured: boolean; allowIndexing: boolean;
  category: { name: string; slug: string } | null; author: { name: string; slug: string } | null;
  cover: Img | null;
};
export type Category = { id: string; name: string; slug: string; description: string };

const CARD_SELECT =
  "id, slug, title, excerpt, language, article_type, published_at, reading_minutes, view_count, is_featured, allow_indexing, cover_alt, " +
  "category:categories(name, slug), author:authors(name, slug), " +
  "cover:media!articles_cover_id_fkey(path, width, height, renditions, alt_text)";

type CardRow = {
  id: string; slug: string; title: string; excerpt: string; language: "km" | "en"; article_type: string;
  published_at: string; reading_minutes: number; view_count: number; is_featured: boolean; allow_indexing: boolean; cover_alt: string;
  category: { name: string; slug: string } | null; author: { name: string; slug: string } | null;
  cover: { path: string; width: number; height: number; renditions: number[]; alt_text: string } | null;
};

function toCard(r: CardRow): Card {
  const c = r.cover;
  const thumbWidth = c?.renditions.find((w) => w >= 960) ?? c?.renditions.at(-1);
  return {
    id: r.id, slug: r.slug, title: r.title, excerpt: r.excerpt, language: r.language, articleType: r.article_type,
    publishedAt: r.published_at, readingMinutes: r.reading_minutes, viewCount: r.view_count, isFeatured: r.is_featured, allowIndexing: r.allow_indexing,
    category: r.category, author: r.author,
    cover: c ? {
      src: publicUrl(c.path),
      thumb: publicUrl(thumbWidth ? renditionPath(c.path, thumbWidth) : c.path),
      srcset: srcsetFor(c.path, c.renditions, c.width),
      width: c.width, height: c.height, alt: r.cover_alt || c.alt_text
    } : null
  };
}

function workspace(): string {
  const id = process.env.JOURNAL_WORKSPACE_ID;
  if (!id) throw new Error("Missing JOURNAL_WORKSPACE_ID.");
  return id;
}

/** Public articles, newest first. The status filter mirrors the row rules (published, or scheduled and due). */
function publicArticles(columns: string = CARD_SELECT) {
  return anonDb().from("articles").select(columns).eq("workspace_id", workspace())
    .in("status", ["published", "scheduled"]).lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false });
}

async function run<T>(q: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await q;
  if (error) throw new Error(`journal_query_failed: ${error.message}`);
  return data as T;
}

export const getCategories = cache(async (): Promise<Category[]> =>
  run(anonDb().from("categories").select("id, name, slug, description").eq("workspace_id", workspace())
    .eq("is_active", true).order("display_order")));

export async function getLatest(opts: { category?: string; type?: string; limit?: number; offset?: number } = {}): Promise<Card[]> {
  let q = publicArticles().neq("status", "archived");
  if (opts.category) {
    const cat = (await getCategories()).find((c) => c.slug === opts.category);
    if (!cat) return [];
    q = q.eq("category_id", cat.id);
  }
  if (opts.type) q = q.eq("article_type", opts.type);
  const from = opts.offset ?? 0;
  const rows = await run<CardRow[]>(q.range(from, from + (opts.limit ?? 12) - 1) as never);
  return rows.map(toCard);
}

export async function getHeroArticles(): Promise<Card[]> {
  const rows = await run<CardRow[]>(publicArticles().neq("status", "archived")
    .or("is_featured.eq.true,is_selected.eq.true").order("is_featured", { ascending: false })
    .order("selected_order").limit(6) as never);
  return rows.map(toCard).sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
}

export async function getTrending(limit = 5): Promise<(Card & { recentViews: number })[]> {
  const ranked = await run<{ article_id: string; views: number }[]>(
    anonDb().rpc("trending", { p_workspace: workspace(), p_days: 7, p_limit: limit }) as never);
  if (!ranked.length) return [];
  const rows = await run<CardRow[]>(publicArticles().in("id", ranked.map((r) => r.article_id)) as never);
  const byId = new Map(rows.map((r) => [r.id, toCard(r)]));
  return ranked.flatMap((r) => {
    const card = byId.get(r.article_id);
    return card ? [{ ...card, recentViews: Number(r.views) }] : [];
  });
}

export async function getPublicStats(): Promise<{ published: number; reads30d: number }> {
  const rows = await run<{ published: number; reads_30d: number }[]>(
    anonDb().rpc("public_stats", { p_workspace: workspace() }) as never);
  return { published: Number(rows[0]?.published ?? 0), reads30d: Number(rows[0]?.reads_30d ?? 0) };
}

export type PublicSettings = {
  publication_description: string; brand_site_url: string; contact_email: string; instagram_url: string;
  facebook_url: string; linkedin_url: string; youtube_url: string; tiktok_url: string; newsletter_enabled: boolean;
};

export const getSettings = cache(async (): Promise<PublicSettings | null> =>
  run(anonDb().from("settings").select(
    "publication_description, brand_site_url, contact_email, instagram_url, facebook_url, linkedin_url, youtube_url, tiktok_url, newsletter_enabled"
  ).eq("workspace_id", workspace()).maybeSingle()));

// ---------------------------------------------------------------- single article

export type Reference = {
  title: string; source_url: string; publisher: string; original_author: string;
  published_date: string | null; accessed_date: string | null; source_type: string; description: string;
};

export type FullArticle = Card & {
  content: unknown; coverCaption: string; updatedAt: string;
  seoTitle: string; seoDescription: string; canonicalUrl: string; allowIndexing: boolean; socialImage: string | null;
  project: { client: string; clientApproved: boolean; industry: string; year: number | null; deliverables: string[] } | null;
  authorFull: { name: string; slug: string; position: string; biography: string; avatar: string | null } | null;
  tags: { name: string; slug: string }[];
  references: Reference[];
  gallery: { img: Img; caption: string }[];
  categoryId: string;
};

type MediaRow = { id?: string; path: string; width: number; height: number; renditions: number[]; alt_text: string };

export function toImg(m: MediaRow, alt?: string): Img {
  const thumbWidth = m.renditions.find((w) => w >= 960) ?? m.renditions.at(-1);
  return {
    src: publicUrl(m.path), thumb: publicUrl(thumbWidth ? renditionPath(m.path, thumbWidth) : m.path),
    srcset: srcsetFor(m.path, m.renditions, m.width), width: m.width, height: m.height, alt: alt || m.alt_text
  };
}

const ARTICLE_SELECT = CARD_SELECT +
  ", content, cover_caption, updated_at, seo_title, seo_description, canonical_url, allow_indexing, category_id, status, " +
  "project_client:project_client_public, project_client_approved, project_industry, project_year, project_deliverables, " +
  "social:media!articles_social_image_id_fkey(path, width, height, renditions, alt_text), " +
  "author_full:authors(name, slug, position, biography, avatar:media(path, width, height, renditions, alt_text)), " +
  "article_tags(tag:tags(name, slug)), " +
  "article_references(title, source_url, publisher, original_author, published_date, accessed_date, source_type, description, display_order), " +
  "gallery_items(caption, display_order, media:media(path, width, height, renditions, alt_text))";

export async function getArticle(slug: string): Promise<FullArticle | null> {
  const rows = await run<Record<string, unknown>[]>(publicArticles(ARTICLE_SELECT).eq("slug", slug).limit(1) as never);
  const r = rows[0] as (CardRow & Record<string, never>) | undefined;
  if (!r) return null;
  const x = r as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const card = toCard(r);
  const isProject = card.articleType === "project";
  return {
    ...card,
    content: x.content, coverCaption: x.cover_caption, updatedAt: x.updated_at, categoryId: x.category_id,
    seoTitle: x.seo_title, seoDescription: x.seo_description, canonicalUrl: x.canonical_url, allowIndexing: x.allow_indexing,
    socialImage: x.social ? publicUrl(x.social.path) : card.cover?.src ?? null,
    project: isProject ? {
      client: x.project_client, clientApproved: x.project_client_approved, industry: x.project_industry, year: x.project_year,
      deliverables: String(x.project_deliverables || "").split("\n").map((s: string) => s.trim()).filter(Boolean)
    } : null,
    authorFull: x.author_full ? {
      name: x.author_full.name, slug: x.author_full.slug, position: x.author_full.position, biography: x.author_full.biography,
      avatar: x.author_full.avatar ? toImg(x.author_full.avatar).thumb : null
    } : null,
    tags: (x.article_tags ?? []).map((t: { tag: { name: string; slug: string } }) => t.tag).filter(Boolean),
    references: [...(x.article_references ?? [])].sort((a, b) => a.display_order - b.display_order),
    gallery: [...(x.gallery_items ?? [])].sort((a, b) => a.display_order - b.display_order)
      .filter((g) => g.media).map((g) => ({ img: toImg(g.media), caption: g.caption }))
  };
}

/** Images used inside the article body, keyed by id, for the renderer. */
export async function getBodyMedia(content: unknown): Promise<Map<string, Img>> {
  const blocks = (content as { blocks?: { type?: string; data?: { media_id?: unknown } }[] })?.blocks ?? [];
  const ids = [...new Set(blocks.filter((b) => b.type === "image" && typeof b.data?.media_id === "string").map((b) => b.data!.media_id as string))];
  if (!ids.length) return new Map();
  const rows = await run<(MediaRow & { id: string })[]>(anonDb().from("media").select("id, path, width, height, renditions, alt_text").in("id", ids) as never);
  return new Map(rows.map((m) => [m.id, toImg(m)]));
}

export async function resolveOldSlug(slug: string): Promise<string | null> {
  return run<string | null>(anonDb().rpc("resolve_slug", { p_workspace: workspace(), p_old_slug: slug }) as never);
}

export async function getRelated(a: { id: string; categoryId: string }, limit = 3): Promise<Card[]> {
  const rows = await run<CardRow[]>(publicArticles().neq("status", "archived").eq("category_id", a.categoryId).neq("id", a.id).limit(limit) as never);
  if (rows.length >= limit) return rows.map(toCard);
  const more = await run<CardRow[]>(publicArticles().neq("status", "archived").neq("id", a.id)
    .not("id", "in", `(${[a.id, ...rows.map((r) => r.id)].join(",")})`).limit(limit - rows.length) as never);
  return [...rows, ...more].map(toCard);
}

// ---------------------------------------------------------------- lists

export async function countPublic(opts: { category?: string } = {}): Promise<number> {
  let q = anonDb().from("articles").select("id", { count: "exact", head: true }).eq("workspace_id", workspace())
    .in("status", ["published", "scheduled"]).lte("published_at", new Date().toISOString());
  if (opts.category) {
    const cat = (await getCategories()).find((c) => c.slug === opts.category);
    if (!cat) return 0;
    q = q.eq("category_id", cat.id);
  }
  const { count, error } = await q;
  if (error) throw new Error(`journal_query_failed: ${error.message}`);
  return count ?? 0;
}

export async function getArchive(): Promise<Card[]> {
  return (await run<CardRow[]>(publicArticles().limit(500) as never)).map(toCard);
}

/** Cards for ids in the given order. Visibility is still decided by the public key. */
export async function getCardsByIds(ids: string[]): Promise<Card[]> {
  if (!ids.length) return [];
  const rows = await run<CardRow[]>(publicArticles().in("id", ids) as never);
  const byId = new Map(rows.map((r) => [r.id, toCard(r)]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

export type StaticPage = { slug: string; title: string; intro: string; body: unknown; needsReview: boolean; updatedAt: string };

export async function getPage(slug: string): Promise<StaticPage | null> {
  const row = await run<{ slug: string; title: string; intro: string; body: unknown; needs_review: boolean; updated_at: string } | null>(
    anonDb().from("pages").select("slug, title, intro, body, needs_review, updated_at").eq("workspace_id", workspace()).eq("slug", slug).maybeSingle() as never);
  return row ? { slug: row.slug, title: row.title, intro: row.intro, body: row.body, needsReview: row.needs_review, updatedAt: row.updated_at } : null;
}

const ARTICLE_TYPES = ["standard", "project", "process", "insight", "announcement", "service"] as const;

/** Full-text search. journal.search runs with the server key (it is private), but the cards are
 *  then fetched with the public key, so a result can never reveal a non-public article. */
export async function searchArticles(opts: { q: string; pillar?: string; type?: string; tag?: string }): Promise<Card[]> {
  const { supabaseService } = await import("@/lib/supabase/server");
  const type = ARTICLE_TYPES.includes(opts.type as (typeof ARTICLE_TYPES)[number]) ? opts.type : null;
  const { data, error } = await supabaseService().schema("journal").rpc("search", {
    p_workspace: workspace(), p_q: opts.q.slice(0, 200), p_category: opts.pillar || null,
    p_author: null, p_type: type, p_tag: opts.tag || null, p_from: null, p_to: null
  });
  if (error) throw new Error(`journal_search_failed: ${error.message}`);
  const ranked = [...((data ?? []) as { id: string; rank: number }[])].sort((a, b) => b.rank - a.rank).slice(0, 48);
  return getCardsByIds(ranked.map((r) => r.id));
}

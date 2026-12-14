// Turning a validated save request into the payload journal.save_article expects,
// and database errors into answers the dashboard can show. No database access here.
import { createHash } from "node:crypto";
import { readingMinutes, renderBlocks, sanitizeContent } from "@/lib/journal/render";
import type { ArticleSave } from "@/lib/journal/schemas";
import { slugify } from "@/lib/journal/slugs";
import { JournalForbidden } from "@/lib/journal/workflow";

export function tagSlug(name: string): string {
  return slugify(name).slice(0, 60).replace(/-+$/, "") || `tag-${createHash("sha1").update(name.toLowerCase()).digest("hex").slice(0, 8)}`;
}

type Placement = { isFeatured: boolean; isSelected: boolean; selectedOrder: number };

export function buildSavePayload(b: ArticleSave, opts: { authorId: string; fallbackId?: string; placement?: Placement }) {
  const content = sanitizeContent(b.content);
  const rendered = renderBlocks(content);
  const slug = slugify(b.slug || b.title) || `article-${(opts.fallbackId ?? createHash("sha1").update(b.title).digest("hex")).replace(/-/g, "").slice(0, 8)}`;
  const seen = new Set<string>();
  const tags = b.tags.map((name) => ({ name, slug: tagSlug(name) })).filter((t) => !seen.has(t.slug) && seen.add(t.slug));
  const place = opts.placement ?? { isFeatured: b.isFeatured, isSelected: b.isSelected, selectedOrder: b.selectedOrder };
  return {
    article_id: b.articleId,
    title: b.title, slug, excerpt: b.excerpt, article_type: b.articleType, language: b.language,
    content, content_text: rendered.text, reading_minutes: readingMinutes(rendered.wordCount),
    category_id: b.categoryId, author_id: opts.authorId,
    cover_id: b.coverId, cover_alt: b.coverAlt, cover_caption: b.coverCaption,
    is_featured: place.isFeatured, is_selected: place.isSelected, selected_order: place.selectedOrder,
    project_client: b.projectClient, project_client_approved: b.projectClientApproved, project_industry: b.projectIndustry,
    project_year: b.projectYear, project_deliverables: b.projectDeliverables,
    seo_title: b.seoTitle, seo_description: b.seoDescription, canonical_url: b.canonicalUrl,
    social_image_id: b.socialImageId, allow_indexing: b.allowIndexing,
    tags,
    references: b.references.map((r) => ({
      title: r.title, source_url: r.sourceUrl, publisher: r.publisher, original_author: r.originalAuthor,
      published_date: r.publishedDate, accessed_date: r.accessedDate, source_type: r.sourceType, description: r.description
    })),
    gallery: b.gallery.map((g) => ({ media_id: g.mediaId, caption: g.caption }))
  };
}

export type ErrorAnswer = { status: number; body: { error: string; message?: string; missing?: string[] } };

/** Database errors start with a code (see journal.apply_action and journal.save_article). */
export function errorFor(e: unknown): ErrorAnswer {
  if (e instanceof JournalForbidden) return { status: 403, body: { error: "forbidden" } };
  const message = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
  const notReady = /not_ready:([a-z_,]+)/.exec(message);
  if (notReady) return { status: 422, body: { error: "not_ready", missing: notReady[1].split(",").filter(Boolean) } };
  const known: [RegExp, number, string][] = [
    [/invalid_transition:\s*(.*)/, 409, "invalid_transition"],
    [/invalid_schedule:\s*(.*)/, 422, "invalid_schedule"],
    [/not_found:\s*(.*)/, 404, "not_found"],
    [/invalid_reference:\s*(.*)/, 400, "invalid_reference"]
  ];
  for (const [re, status, error] of known) {
    const m = re.exec(message);
    if (m) return { status, body: { error, message: m[1] } };
  }
  return { status: 500, body: { error: "server_error" } };
}

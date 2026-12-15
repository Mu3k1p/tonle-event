// Zod request bodies for the Journal's server routes, in the main site's style:
// every route parses its body with one of these before doing anything else.
import { z } from "zod";

const httpUrl = z.string().trim().max(600).refine((v) => v === "" || /^https?:\/\/[^\s]+$/i.test(v), {
  message: "Enter a full web address starting with http:// or https://"
});
const uuid = z.string().uuid();
const optionalUuid = uuid.nullable().optional().transform((v) => v ?? null);
const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().transform((v) => v ?? null);

export const STATUSES = ["draft", "in_review", "scheduled", "published", "archived", "trash"] as const;
export const ARTICLE_TYPES = ["standard", "project", "process", "insight", "announcement", "service"] as const;
export const ACTION_NAMES = [
  "submit", "return_to_draft", "approve_publish", "publish", "schedule", "unschedule",
  "unpublish", "archive", "restore", "trash", "delete_permanently"
] as const;
export const SOURCE_TYPES = ["article", "report", "book", "website", "video", "interview", "dataset", "other"] as const;

export const ReferenceInput = z.object({
  title: z.string().trim().min(1).max(300),
  sourceUrl: httpUrl.default(""),
  publisher: z.string().trim().max(200).default(""),
  originalAuthor: z.string().trim().max(200).default(""),
  publishedDate: dateString,
  accessedDate: dateString,
  sourceType: z.enum(SOURCE_TYPES).default("article"),
  description: z.string().trim().max(600).default("")
});

const GalleryInput = z.object({ mediaId: uuid, caption: z.string().trim().max(300).default("") });

const tagList = z
  .array(z.string())
  .max(30)
  .default([])
  .transform((tags) => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of tags) {
      const name = raw.replace(/\s+/g, " ").trim().slice(0, 60);
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        out.push(name);
      }
    }
    return out;
  });

export const ArticleSaveBody = z.object({
  articleId: optionalUuid,
  title: z.string().trim().min(1).max(200),
  slug: z.string().trim().max(200).default(""),
  excerpt: z.string().trim().max(300).default(""),
  articleType: z.enum(ARTICLE_TYPES).default("standard"),
  language: z.enum(["km", "en"]).default("km"),
  categoryId: uuid,
  authorId: optionalUuid,
  tags: tagList,
  content: z.record(z.unknown()).default({}),
  coverId: optionalUuid,
  coverAlt: z.string().trim().max(300).default(""),
  coverCaption: z.string().trim().max(300).default(""),
  gallery: z.array(GalleryInput).max(60).default([]),
  references: z.array(ReferenceInput).max(50).default([]),
  isFeatured: z.boolean().default(false),
  isSelected: z.boolean().default(false),
  selectedOrder: z.number().int().min(0).max(999).default(0),
  projectClient: z.string().trim().max(150).default(""),
  projectClientApproved: z.boolean().default(false),
  projectIndustry: z.string().trim().max(120).default(""),
  projectYear: z.number().int().min(1990).max(2100).nullable().optional().transform((v) => v ?? null),
  projectDeliverables: z.string().max(2000).default(""),
  seoTitle: z.string().trim().max(70).default(""),
  seoDescription: z.string().trim().max(160).default(""),
  canonicalUrl: httpUrl.default(""),
  socialImageId: optionalUuid,
  allowIndexing: z.boolean().default(true)
});
export type ArticleSave = z.infer<typeof ArticleSaveBody>;

export const ActionBody = z.object({
  articleId: uuid,
  action: z.enum(ACTION_NAMES),
  when: z.string().datetime({ offset: true }).optional()
});

export const BulkBody = z.object({
  action: z.enum(ACTION_NAMES),
  ids: z.array(uuid).min(1).max(100),
  confirmPermanent: z.boolean().optional()
});

export const AutosaveBody = z.object({
  articleId: uuid,
  title: z.string().max(200).optional(),
  excerpt: z.string().max(300).optional(),
  content: z.record(z.unknown()).optional(),
  discard: z.boolean().optional()
});

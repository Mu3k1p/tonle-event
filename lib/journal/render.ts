// Editor.js block JSON to sanitised HTML, plus the table of contents and plain
// text. Nothing an editor types is output verbatim: inline HTML passes through
// sanitize-html with a short allow-list, and embeds are rebuilt from a parsed
// video or post id so only known providers can be framed.
// Port of the Django reference (journal/rendering.py); same rules, same tests.

import sanitizeHtml from "sanitize-html";

export const ALLOWED_BLOCKS = new Set([
  "header", "paragraph", "list", "quote", "pullquote", "callout", "image", "table", "embed", "delimiter"
]);
const INLINE_TAGS = ["b", "strong", "i", "em", "a", "br", "mark", "code"];
const CALLOUT_VARIANTS = new Set(["note", "insight", "key"]);
const IMAGE_LAYOUTS = new Set(["inline", "wide", "full"]);
const WORDS_PER_MINUTE = 220;

export type TocEntry = { level: 2 | 3; text: string; anchor: string };
export type RenderResult = { html: string; toc: TocEntry[]; text: string; wordCount: number };
export type MediaInfo = { width: number; height: number; altText: string; src: string; srcset: string };
export type MediaLookup = (id: string) => MediaInfo | undefined;

type Data = Record<string, unknown>;

export function readingMinutes(wordCount: number): number {
  return Math.max(1, Math.ceil(wordCount / WORDS_PER_MINUTE));
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&amp;/g, "&");
}

const siteUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");

export function cleanInline(value: unknown): string {
  if (typeof value !== "string") return "";
  return sanitizeHtml(value, {
    allowedTags: INLINE_TAGS,
    allowedAttributes: { a: ["href", "rel", "target"] },
    allowedSchemes: ["http", "https", "mailto"],
    transformTags: {
      a: (_tag, attribs) => {
        const href = attribs.href ?? "";
        const external = /^https?:\/\//i.test(href) && !(siteUrl() && href.startsWith(siteUrl()));
        const attrs: Record<string, string> = { href, rel: "noopener noreferrer" };
        if (external) attrs.target = "_blank";
        return { tagName: "a", attribs: attrs };
      }
    }
  });
}

export function plainText(value: unknown): string {
  if (typeof value !== "string") return "";
  return decodeEntities(sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} })).trim();
}

// ---------- embeds ----------


export { embedSrc } from "@/lib/journal/embed";
import { embedSrc } from "@/lib/journal/embed";

// ---------- renderer ----------

function anchorSlug(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s-]/gu, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .slice(0, 60);
}

class Renderer {
  toc: TocEntry[] = [];
  textParts: string[] = [];
  anchors = new Set<string>();
  constructor(private media?: MediaLookup) {}

  private anchorFor(text: string): string {
    const base = anchorSlug(text) || `section-${this.anchors.size + 1}`;
    let anchor = base;
    for (let n = 2; this.anchors.has(anchor); n++) anchor = `${base}-${n}`;
    this.anchors.add(anchor);
    return anchor;
  }

  private addText(value: unknown): string {
    const text = plainText(value);
    if (text) this.textParts.push(text);
    return text;
  }

  header(d: Data): string {
    const level = Number(d.level ?? 2);
    const tag = level >= 3 ? "h3" : "h2";
    const text = this.addText(d.text);
    if (!text) return "";
    const anchor = this.anchorFor(text);
    this.toc.push({ level: tag === "h3" ? 3 : 2, text, anchor });
    return `<${tag} id="${escapeHtml(anchor)}">${escapeHtml(text)}</${tag}>`;
  }

  paragraph(d: Data): string {
    if (!this.addText(d.text)) return "";
    return `<p>${cleanInline(d.text)}</p>`;
  }

  private listItems(items: unknown, tag: string, depth = 0): string {
    if (!Array.isArray(items) || depth > 4) return "";
    const out: string[] = [];
    for (const item of items) {
      let content: unknown;
      let children: unknown = [];
      if (typeof item === "string") content = item;
      else if (item && typeof item === "object") {
        content = (item as Data).content ?? "";
        children = (item as Data).items ?? [];
      } else continue;
      this.addText(content);
      const nested = Array.isArray(children) && children.length ? this.listItems(children, tag, depth + 1) : "";
      out.push(`<li>${cleanInline(content)}${nested}</li>`);
    }
    return out.length ? `<${tag}>${out.join("")}</${tag}>` : "";
  }

  list(d: Data): string {
    return this.listItems(d.items, d.style === "ordered" ? "ol" : "ul");
  }

  quote(d: Data): string {
    if (!this.addText(d.text)) return "";
    const caption = plainText(d.caption);
    const cite = caption ? `<cite>${escapeHtml(caption)}</cite>` : "";
    return `<blockquote class="quote"><p>${cleanInline(d.text)}</p>${cite}</blockquote>`;
  }

  pullquote(d: Data): string {
    const text = this.addText(d.text);
    if (!text) return "";
    const caption = plainText(d.caption);
    const cap = caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : "";
    return `<figure class="pullquote"><blockquote><p>${escapeHtml(text)}</p></blockquote>${cap}</figure>`;
  }

  callout(d: Data): string {
    const variant = CALLOUT_VARIANTS.has(String(d.variant)) ? String(d.variant) : "note";
    const title = this.addText(d.title);
    if (!this.addText(d.text) && !title) return "";
    const titleHtml = title ? `<p class="callout__title">${escapeHtml(title)}</p>` : "";
    return `<aside class="callout callout--${variant}">${titleHtml}<p>${cleanInline(d.text)}</p></aside>`;
  }

  image(d: Data): string {
    const id = typeof d.media_id === "string" ? d.media_id : "";
    const media = id && this.media ? this.media(id) : undefined;
    if (!media) return "";
    const alt = plainText(d.alt) || media.altText;
    const caption = plainText(d.caption);
    this.addText(caption);
    const layout = IMAGE_LAYOUTS.has(String(d.layout)) ? String(d.layout) : "inline";
    const cap = caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : "";
    return (
      `<figure class="figure figure--${layout}">` +
      `<img src="${escapeHtml(media.src)}" srcset="${escapeHtml(media.srcset)}" ` +
      `sizes="(min-width: 1100px) 900px, 100vw" alt="${escapeHtml(alt)}" ` +
      `width="${media.width}" height="${media.height}" loading="lazy" decoding="async">` +
      `${cap}</figure>`
    );
  }

  table(d: Data): string {
    const rows = d.content;
    if (!Array.isArray(rows) || rows.length === 0) return "";
    const withHead = Boolean(d.withHeadings);
    const parts: string[] = [];
    rows.forEach((row, i) => {
      if (!Array.isArray(row)) return;
      const cell = withHead && i === 0 ? "th" : "td";
      for (const c of row) this.addText(c);
      parts.push(`<tr>${row.map((c) => `<${cell}>${cleanInline(c)}</${cell}>`).join("")}</tr>`);
    });
    const body = withHead && parts.length
      ? `<thead>${parts[0]}</thead><tbody>${parts.slice(1).join("")}</tbody>`
      : `<tbody>${parts.join("")}</tbody>`;
    return `<div class="table-wrap"><table>${body}</table></div>`;
  }

  embed(d: Data): string {
    const found = embedSrc(d.source);
    if (!found) return "";
    const caption = plainText(d.caption);
    this.addText(caption);
    const cap = caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : "";
    const title = escapeHtml(caption || `Embedded ${found.provider} content`);
    return (
      `<figure class="embed embed--${found.provider} ${found.ratio}"><div class="embed__frame">` +
      `<iframe src="${escapeHtml(found.src)}" title="${title}" loading="lazy" ` +
      `allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen ` +
      `referrerpolicy="strict-origin-when-cross-origin"></iframe></div>${cap}</figure>`
    );
  }

  delimiter(): string {
    return '<hr class="delimiter">';
  }
}

export function renderBlocks(content: unknown, media?: MediaLookup): RenderResult {
  const blocks = content && typeof content === "object" ? (content as Data).blocks : undefined;
  if (!Array.isArray(blocks)) return { html: "", toc: [], text: "", wordCount: 0 };
  const r = new Renderer(media);
  const out: string[] = [];
  for (const block of blocks) {
    if (!block || typeof block !== "object") continue;
    const type = String((block as Data).type);
    if (!ALLOWED_BLOCKS.has(type)) continue;
    const raw = (block as Data).data;
    const data = raw && typeof raw === "object" ? (raw as Data) : {};
    const html = (r as unknown as Record<string, (d: Data) => string>)[type].call(r, data);
    if (html) out.push(html);
  }
  const text = r.textParts.join("\n");
  return { html: out.join("\n"), toc: r.toc, text, wordCount: text.split(/\s+/).filter(Boolean).length };
}

export function extractText(content: unknown): string {
  return renderBlocks(content).text;
}

export function validateContent(content: unknown): string[] {
  if (content === null || content === undefined || content === "") return [];
  if (typeof content !== "object" || Array.isArray(content)) return ["Content must be an Editor.js document."];
  const blocks = (content as Data).blocks;
  if (blocks === undefined) return [];
  if (!Array.isArray(blocks)) return ["Content blocks are malformed."];
  const errors: string[] = [];
  blocks.forEach((block, i) => {
    const n = i + 1;
    const type = block && typeof block === "object" ? String((block as Data).type) : typeof block;
    if (!ALLOWED_BLOCKS.has(type)) {
      errors.push(`Block ${n}: unsupported block type "${type}".`);
      return;
    }
    const data = ((block as Data).data ?? {}) as Data;
    if (type === "image" && !plainText(data.alt)) errors.push(`Block ${n}: every image needs alternative text.`);
    if (type === "embed" && !embedSrc(data.source)) {
      errors.push(`Block ${n}: only YouTube, Vimeo, Instagram and X links can be embedded.`);
    }
  });
  return errors;
}

// ---------- cleaning on save ----------

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function cleanValue(key: string, value: unknown, depth: number): unknown {
  if (depth > 6) return null;
  if (typeof value === "string") {
    switch (key) {
      case "media_id": return UUID_RE.test(value) ? value : "";
      case "layout": return IMAGE_LAYOUTS.has(value) ? value : "inline";
      case "variant": return CALLOUT_VARIANTS.has(value) ? value : "note";
      case "style": return value === "ordered" ? "ordered" : "unordered";
      case "source": return embedSrc(value) ? value : "";
      case "preview": {
        // Editor-only thumbnail address: must point at this project's storage.
        const base = `${(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "")}/storage/v1/object/public/`;
        return base.length > 30 && value.startsWith(base) && !/["'<>\s]/.test(value) ? value : "";
      }
      default: return cleanInline(value);
    }
  }
  if (typeof value === "number" || typeof value === "boolean" || value === null) return value;
  if (Array.isArray(value)) return value.slice(0, 500).map((v) => cleanValue(key, v, depth + 1));
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Data).slice(0, 50)) out[k] = cleanValue(k, v, depth + 1);
    return out;
  }
  return null;
}

/**
 * Cleans an Editor.js document before it is stored. Every text field keeps only the
 * inline tags the public renderer allows, so stored content is safe even where the
 * dashboard editor shows it as HTML. Unknown block types are dropped.
 */
export function sanitizeContent(content: unknown): { blocks: { type: string; data: Record<string, unknown> }[]; [k: string]: unknown } {
  if (!content || typeof content !== "object" || Array.isArray(content)) return { blocks: [] };
  const c = content as Data;
  const blocks = Array.isArray(c.blocks) ? c.blocks : [];
  return {
    ...(typeof c.time === "number" ? { time: c.time } : {}),
    ...(typeof c.version === "string" ? { version: plainText(c.version).slice(0, 20) } : {}),
    blocks: blocks.slice(0, 1000).flatMap((b) => {
      const type = b && typeof b === "object" ? String((b as Data).type) : "";
      if (!ALLOWED_BLOCKS.has(type)) return [];
      const data = cleanValue("data", (b as Data).data ?? {}, 0);
      return [{ type, data: (data && typeof data === "object" ? data : {}) as Record<string, unknown> }];
    })
  };
}

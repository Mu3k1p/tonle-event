import { describe, expect, it } from "vitest";
import { readingMinutes, renderBlocks, validateContent, type MediaInfo } from "@/lib/journal/render";

const doc = (...blocks: unknown[]) => ({ blocks });
const b = (type: string, data: Record<string, unknown> = {}) => ({ type, data });

const MEDIA: Record<string, MediaInfo> = {
  "11111111-1111-1111-1111-111111111111": {
    width: 1600, height: 1000, altText: "Studio", src: "https://cdn/x_w1600.webp", srcset: "https://cdn/x_w480.webp 480w"
  }
};
const lookup = (id: string) => MEDIA[id];

describe("renderBlocks", () => {
  it("renders each block type", () => {
    const r = renderBlocks(doc(
      b("header", { text: "Intro", level: 2 }),
      b("header", { text: "Detail", level: 3 }),
      b("header", { text: "Big", level: 1 }),
      b("paragraph", { text: "Hello <b>world</b> <i>now</i>" }),
      b("list", { style: "ordered", items: [{ content: "One", items: [{ content: "Nested", items: [] }] }] }),
      b("list", { style: "unordered", items: ["Legacy item"] }),
      b("quote", { text: "A quote", caption: "Someone" }),
      b("pullquote", { text: "Pull it", caption: "Author" }),
      b("callout", { variant: "insight", title: "Note", text: "Body" }),
      b("table", { withHeadings: true, content: [["H1", "H2"], ["a", "b"]] }),
      b("embed", { service: "youtube", source: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" }),
      b("embed", { service: "vimeo", source: "https://vimeo.com/76979871" }),
      b("image", { media_id: "11111111-1111-1111-1111-111111111111", alt: "Desk", caption: "Our desk" }),
      b("delimiter")
    ), lookup);
    const html = r.html;
    expect(html).toContain('<h2 id="intro">Intro</h2>');
    expect(html).toContain('<h3 id="detail">Detail</h3>');
    expect(html).toContain('<h2 id="big">Big</h2>');
    expect(html).not.toContain("<h1");
    expect(html).toContain("<b>world</b>");
    expect(html).toContain("<li>One<ol><li>Nested</li></ol></li>");
    expect(html).toContain("<li>Legacy item</li>");
    expect(html).toContain("<blockquote");
    expect(html).toContain('class="pullquote"');
    expect(html).toContain('class="callout callout--insight"');
    expect(html).toContain("<th>H1</th>");
    expect(html).toContain("<td>a</td>");
    expect(html).toContain("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(html).toContain("https://player.vimeo.com/video/76979871");
    expect(html).toContain('alt="Desk"');
    expect(html).toContain("<figcaption>Our desk</figcaption>");
    expect(html).toContain("<hr");
    expect(r.toc.map((t) => [t.level, t.anchor])).toEqual([[2, "intro"], [3, "detail"], [2, "big"]]);
  });

  it("strips hostile content", () => {
    const html = renderBlocks(doc(
      b("paragraph", { text: 'Hi<script>alert(1)</script><img src=x onerror="alert(2)">' }),
      b("paragraph", { text: '<a href="javascript:alert(3)">bad</a> <a href="https://example.com" onclick="x()">ok</a>' }),
      b("embed", { service: "custom", source: "https://evil.example/x", embed: "https://evil.example/frame" }),
      b("embed", { service: "youtube", source: "https://evil.example/watch?v=dQw4w9WgXcQ" }),
      b("header", { text: "<script>bad()</script>Title", level: 2 }),
      b("rawhtml", { html: "<iframe src='https://evil.example'></iframe>" })
    )).html;
    for (const bad of ["<script", "onerror", "javascript:", "onclick", "evil.example", "<img"]) {
      expect(html).not.toContain(bad);
    }
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("makes repeated heading anchors unique", () => {
    const r = renderBlocks(doc(b("header", { text: "Process", level: 2 }), b("header", { text: "Process", level: 2 })));
    expect(r.toc.map((t) => t.anchor)).toEqual(["process", "process-2"]);
  });

  it("gives Khmer headings a usable anchor", () => {
    const r = renderBlocks(doc(b("header", { text: "សេចក្តីផ្តើម", level: 2 })));
    expect(r.toc[0].anchor.length).toBeGreaterThan(0);
  });

  it("counts words and reading time", () => {
    expect(readingMinutes(440)).toBe(2);
    expect(readingMinutes(0)).toBe(1);
    expect(renderBlocks(doc(b("paragraph", { text: Array(440).fill("word").join(" ") }))).wordCount).toBe(440);
  });

  it("skips an image whose media no longer exists", () => {
    expect(renderBlocks(doc(b("image", { media_id: "99999999-9999-9999-9999-999999999999", alt: "x" })), lookup).html.trim()).toBe("");
  });

  it("returns nothing for a malformed document", () => {
    expect(renderBlocks({ blocks: "nope" }).html).toBe("");
    expect(renderBlocks(null).html).toBe("");
  });
});

describe("validateContent", () => {
  it("accepts allowed blocks and reports problems", () => {
    expect(validateContent(doc(b("paragraph", { text: "ok" })))).toEqual([]);
    expect(validateContent({})).toEqual([]);
    expect(validateContent(doc(b("rawhtml", { html: "x" })))[0]).toMatch(/unsupported block type/);
    expect(validateContent({ blocks: "nope" }).length).toBe(1);
    expect(validateContent(doc(b("image", { media_id: "x", alt: "" })))[0]).toMatch(/alternative text/);
    expect(validateContent(doc(b("embed", { source: "https://evil.example/x" })))[0]).toMatch(/YouTube, Vimeo, Instagram/);
  });
});

import { sanitizeContent } from "@/lib/journal/render";

describe("sanitizeContent (applied on every save)", () => {
  it("strips scripts and event handlers from every text field, keeping safe formatting", () => {
    const dirty = { time: 1, blocks: [
      { type: "paragraph", data: { text: 'Hi <b>bold</b><img src=x onerror="alert(1)"><script>x</script>' } },
      { type: "callout", data: { variant: "note\" onclick=\"x", title: "<svg onload=alert(1)>T", text: '<a href="javascript:alert(1)">x</a>' } },
      { type: "list", data: { style: "ordered", items: [{ content: "<iframe src=//evil>", items: [] }, "<img src=x onerror=y>"] } },
      { type: "table", data: { withHeadings: true, content: [["<b>a</b>", "<script>b</script>"]] } },
      { type: "image", data: { media_id: "not-a-uuid", alt: "<img onerror=1>", layout: "huge", preview: "javascript:alert(1)" } },
      { type: "embed", data: { source: "javascript:alert(1)", caption: "<b>c</b>" } }
    ] };
    const out = JSON.stringify(sanitizeContent(dirty));
    for (const bad of ["onerror", "<script", "javascript:", "<iframe", "onload", "onclick", "<svg"]) expect(out).not.toContain(bad);
    expect(out).toContain("<b>bold</b>");
    const blocks = (sanitizeContent(dirty) as { blocks: { data: Record<string, unknown> }[] }).blocks;
    expect(blocks[1].data.variant).toBe("note");
    expect(blocks[4].data.media_id).toBe("");
    expect(blocks[4].data.layout).toBe("inline");
    expect(blocks[4].data.preview).toBe("");
  });

  it("drops unknown block types and non-object input", () => {
    expect(sanitizeContent({ blocks: [{ type: "script", data: { text: "x" } }] })).toEqual({ blocks: [] });
    expect(sanitizeContent("nope")).toEqual({ blocks: [] });
  });
});

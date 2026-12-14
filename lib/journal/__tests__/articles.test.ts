import { describe, expect, it } from "vitest";
import { buildSavePayload, errorFor, tagSlug } from "@/lib/journal/article-save";
import { ArticleSaveBody } from "@/lib/journal/schemas";
import { JournalForbidden } from "@/lib/journal/workflow";

const CAT = "11111111-1111-4111-8111-111111111111";
const AUTHOR = "22222222-2222-4222-8222-222222222222";

function body(extra: Record<string, unknown> = {}) {
  return ArticleSaveBody.parse({ title: "Hello World", categoryId: CAT, ...extra });
}

describe("buildSavePayload", () => {
  it("makes a slug from the title and counts words", () => {
    const p = buildSavePayload(body({ content: { blocks: [{ type: "paragraph", data: { text: "one two <b>three</b>" } }] } }), { authorId: AUTHOR });
    expect(p.slug).toBe("hello-world");
    expect(p.content_text).toContain("one two three");
    expect(p.reading_minutes).toBe(1);
    expect(p.author_id).toBe(AUTHOR);
  });

  it("gives Khmer-only titles a usable address", () => {
    const p = buildSavePayload(body({ title: "សួស្តី" }), { authorId: AUTHOR, fallbackId: "abcdef12-0000" });
    expect(p.slug).toBe("article-abcdef12");
  });

  it("keeps an editor's chosen slug, cleaned", () => {
    expect(buildSavePayload(body({ slug: "My Custom  Slug!" }), { authorId: AUTHOR }).slug).toBe("my-custom-slug");
  });

  it("can hold homepage placement back for authors", () => {
    const p = buildSavePayload(body({ isFeatured: true, isSelected: true }), { authorId: AUTHOR, placement: { isFeatured: false, isSelected: false, selectedOrder: 0 } });
    expect([p.is_featured, p.is_selected]).toEqual([false, false]);
  });

  it("turns tags into name and address pairs", () => {
    const p = buildSavePayload(body({ tags: ["Web Design", "web design", "ការរចនា"] }), { authorId: AUTHOR });
    expect(p.tags.map((t) => t.slug)).toEqual(["web-design", tagSlug("ការរចនា")]);
    expect(tagSlug("ការរចនា")).toMatch(/^tag-[a-f0-9]{8}$/);
  });
});

describe("errorFor", () => {
  it("maps database messages to statuses people can act on", () => {
    expect(errorFor(new Error("not_ready:excerpt,cover"))).toEqual({ status: 422, body: { error: "not_ready", missing: ["excerpt", "cover"] } });
    expect(errorFor(new Error("invalid_transition: publish is not possible")).status).toBe(409);
    expect(errorFor(new Error("invalid_schedule: choose a time in the future")).status).toBe(422);
    expect(errorFor(new Error("not_found: article x")).status).toBe(404);
    expect(errorFor(new Error("invalid_reference: media")).status).toBe(400);
    expect(errorFor(new JournalForbidden()).status).toBe(403);
    expect(errorFor(new Error("something odd")).status).toBe(500);
  });
});

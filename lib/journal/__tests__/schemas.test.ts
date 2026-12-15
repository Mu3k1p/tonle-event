import { describe, expect, it } from "vitest";
import { ActionBody, ArticleSaveBody, BulkBody, ReferenceInput } from "@/lib/journal/schemas";

const base = {
  title: "Designing a hotel website",
  categoryId: "c0000000-0000-0000-0000-000000000001",
  content: { blocks: [{ type: "paragraph", data: { text: "Hi" } }] }
};

describe("request schemas", () => {
  it("accepts a minimal article and fills defaults", () => {
    const parsed = ArticleSaveBody.parse(base);
    expect(parsed.excerpt).toBe("");
    expect(parsed.language).toBe("km");
    expect(parsed.articleType).toBe("standard");
    expect(parsed.tags).toEqual([]);
    expect(parsed.references).toEqual([]);
  });

  it("rejects unsafe or oversized fields", () => {
    expect(ArticleSaveBody.safeParse({ ...base, canonicalUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(ArticleSaveBody.safeParse({ ...base, excerpt: "x".repeat(301) }).success).toBe(false);
    expect(ArticleSaveBody.safeParse({ ...base, seoDescription: "x".repeat(161) }).success).toBe(false);
    expect(ArticleSaveBody.safeParse({ ...base, title: "  " }).success).toBe(false);
    expect(ArticleSaveBody.safeParse({ ...base, categoryId: "not-a-uuid" }).success).toBe(false);
  });

  it("normalises tags: trimmed, de-duplicated ignoring case, at most 60 characters", () => {
    const parsed = ArticleSaveBody.parse({ ...base, tags: [" Hospitality ", "hospitality", "Web  design", ""] });
    expect(parsed.tags).toEqual(["Hospitality", "Web design"]);
  });

  it("validates reference URLs", () => {
    expect(ReferenceInput.safeParse({ title: "Guide", sourceUrl: "https://example.org/a" }).success).toBe(true);
    expect(ReferenceInput.safeParse({ title: "Guide", sourceUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(ReferenceInput.safeParse({ title: "", sourceUrl: "" }).success).toBe(false);
  });

  it("validates actions and bulk requests", () => {
    expect(ActionBody.safeParse({ articleId: base.categoryId, action: "publish" }).success).toBe(true);
    expect(ActionBody.safeParse({ articleId: base.categoryId, action: "explode" }).success).toBe(false);
    expect(BulkBody.safeParse({ action: "trash", ids: [] }).success).toBe(false);
    expect(BulkBody.safeParse({ action: "delete_permanently", ids: [base.categoryId] }).success).toBe(true);
  });
});

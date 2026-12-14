import { describe, expect, it } from "vitest";
import { nextFreeSlug, slugify } from "@/lib/journal/slugs";

describe("slugify", () => {
  it("makes lowercase ASCII slugs", () => {
    expect(slugify("Designing for Trust")).toBe("designing-for-trust");
    expect(slugify("My Custom Slug!")).toBe("my-custom-slug");
    expect(slugify("  Café   Crème  ")).toBe("cafe-creme");
    expect(slugify("a".repeat(250)).length).toBe(200);
  });

  it("returns empty for titles with no Latin letters", () => {
    expect(slugify("ការរចនាគេហទំព័រ")).toBe("");
  });
});

describe("nextFreeSlug", () => {
  it("numbers duplicates", () => {
    expect(nextFreeSlug("designing-for-trust", [])).toBe("designing-for-trust");
    expect(nextFreeSlug("designing-for-trust", ["designing-for-trust"])).toBe("designing-for-trust-2");
    expect(nextFreeSlug("designing-for-trust", ["designing-for-trust", "designing-for-trust-2"])).toBe("designing-for-trust-3");
  });
});

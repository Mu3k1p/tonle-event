import { describe, expect, it } from "vitest";
import { clickUrl, confirmationEmail, campaignEmail, normalizeEmail, verifyClick } from "@/lib/journal/newsletter";

const SECRET = "test-secret-for-sessions-0123456789";
const TOKEN = "11111111-1111-4111-8111-111111111111";

describe("normalizeEmail", () => {
  it("accepts ordinary addresses, lower-cased and trimmed", () => {
    expect(normalizeEmail("  Dara@Example.COM ")).toBe("dara@example.com");
  });
  it("refuses things that are not addresses", () => {
    for (const bad of ["", "no-at-sign", "a@b", "a b@c.com", "x@y.z<script>", "a".repeat(250) + "@x.com"]) expect(normalizeEmail(bad)).toBeNull();
  });
});

describe("signed click links", () => {
  it("round-trip and refuse tampering", () => {
    const url = clickUrl("https://journal.tonle.com", TOKEN, "https://journal.tonle.com/journal/article/x", SECRET);
    const u = new URL(url);
    const p = { d: u.searchParams.get("d")!, u: u.searchParams.get("u")!, s: u.searchParams.get("s")! };
    expect(verifyClick(p, SECRET)).toBe("https://journal.tonle.com/journal/article/x");
    expect(verifyClick({ ...p, u: "https://evil.example/" }, SECRET)).toBeNull();
    expect(verifyClick({ ...p, s: "0".repeat(p.s.length) }, SECRET)).toBeNull();
  });
});

describe("emails", () => {
  it("confirmation email carries the link and no tracking", () => {
    const m = confirmationEmail("en", "https://site/journal/newsletter/confirm?token=abc");
    expect(m.html).toContain("https://site/journal/newsletter/confirm?token=abc");
    expect(m.text).toContain("confirm?token=abc");
    expect(m.html).not.toMatch(/<img[^>]+(1x1|pixel)/i);
  });

  it("campaign email escapes text, links through click tracking and has an unsubscribe link", () => {
    const m = campaignEmail({
      lang: "en", subject: "Week <1>", preheader: "Hi", introHtml: "<p>Hello</p>",
      articles: [{ title: "A & B", excerpt: "x", url: "https://site/journal/article/a", image: null, pillar: "Creative Process" }],
      link: (u) => `https://site/c?u=${encodeURIComponent(u)}`, unsubscribeUrl: "https://site/journal/newsletter/unsubscribe?token=t",
      siteUrl: "https://site"
    });
    expect(m.html).toContain("Week &lt;1&gt;");
    expect(m.html).toContain("A &amp; B");
    expect(m.html).toContain("https://site/c?u=https%3A%2F%2Fsite%2Fjournal%2Farticle%2Fa");
    expect(m.html).toContain("unsubscribe?token=t");
    expect(m.text).toContain("A & B");
    expect(m.html).toContain("Powered by Tonle Technologies");
  });
});

describe("click links without a secret", () => {
  it("are never trusted", () => {
    expect(verifyClick({ d: "x", u: "https://site/a", s: "anything" }, "")).toBeNull();
    expect(() => clickUrl("https://site", "d", "https://site/a", "")).toThrow();
  });
});

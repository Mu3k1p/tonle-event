import { describe, expect, it } from "vitest";
import { deviceFrom, isBot, referrerDomain, visitorHash } from "@/lib/journal/views";

describe("reading statistics helpers", () => {
  it("makes a daily code that never contains the address", () => {
    const a = visitorHash("203.0.113.5", "Firefox", "secret", new Date("2026-12-14T03:00:00Z"));
    expect(a).toMatch(/^[a-f0-9]{64}$/);
    expect(a).not.toContain("203");
    expect(visitorHash("203.0.113.5", "Firefox", "secret", new Date("2026-12-14T20:00:00Z"))).toBe(a);
    expect(visitorHash("203.0.113.5", "Firefox", "secret", new Date("2026-12-15T03:00:00Z"))).not.toBe(a);
  });

  it("sorts devices and ignores bots", () => {
    expect(deviceFrom("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)")).toBe("mobile");
    expect(deviceFrom("Mozilla/5.0 (iPad; CPU OS 17_0)")).toBe("tablet");
    expect(deviceFrom("Mozilla/5.0 (Windows NT 10.0)")).toBe("desktop");
    expect(isBot("Googlebot/2.1")).toBe(true);
    expect(isBot("")).toBe(true);
  });

  it("keeps only outside referrer domains", () => {
    expect(referrerDomain("https://www.facebook.com/some/post", "journal.tonle.com")).toBe("facebook.com");
    expect(referrerDomain("https://journal.tonle.com/journal", "journal.tonle.com")).toBe("");
    expect(referrerDomain("not a url", "x")).toBe("");
  });
});

import { describe, expect, it } from "vitest";
import { compactNumber, isNew, timeAgo } from "@/lib/journal/format";

const NOW = new Date("2026-12-14T12:00:00Z");

describe("timeAgo", () => {
  it("speaks in minutes, hours and days", () => {
    expect(timeAgo("2026-12-14T11:45:00Z", "en", NOW)).toBe("15m ago");
    expect(timeAgo("2026-12-14T09:00:00Z", "en", NOW)).toBe("3h ago");
    expect(timeAgo("2026-12-12T12:00:00Z", "en", NOW)).toBe("2d ago");
    expect(timeAgo("2026-12-14T11:59:40Z", "en", NOW)).toBe("just now");
  });

  it("uses Khmer words and digits in Khmer", () => {
    expect(timeAgo("2026-12-14T09:00:00Z", "km", NOW)).toBe("៣ ម៉ោងមុន");
  });

  it("falls back to a date after a week", () => {
    expect(timeAgo("2026-11-02T12:00:00Z", "en", NOW)).toBe("2 Nov 2026");
  });
});

describe("compactNumber and isNew", () => {
  it("shortens large counts", () => {
    expect(compactNumber(950, "en")).toBe("950");
    expect(compactNumber(12_400, "en")).toBe("12.4K");
  });

  it("marks stories from the last two days as new", () => {
    expect(isNew("2026-12-13T12:00:00Z", NOW)).toBe(true);
    expect(isNew("2026-12-11T12:00:00Z", NOW)).toBe(false);
  });
});

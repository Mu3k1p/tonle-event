// Runs against the dev database (seeded with scripts/journal-seed-dev.ts); skipped without keys.
import { describe, expect, it } from "vitest";
import { getCategories, getHeroArticles, getLatest, getPublicStats, getTrending } from "@/lib/journal/public";

const live = Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY && process.env.JOURNAL_WORKSPACE_ID);

describe.skipIf(!live)("public data (dev database, public key)", () => {
  it("lists the five pillars in order", async () => {
    expect((await getCategories()).map((c) => c.slug)).toEqual([
      "portfolio-projects", "creative-process", "industry-insights", "brand-culture", "services-solutions"
    ]);
  });

  it("returns newest first with covers, and filters by pillar", async () => {
    const latest = await getLatest({ limit: 5 });
    expect(latest.length).toBeGreaterThan(0);
    const dates = latest.map((c) => c.publishedAt);
    expect([...dates].sort().reverse()).toEqual(dates);
    expect(latest[0].cover?.srcset).toContain("w,");
    const process = await getLatest({ category: "creative-process" });
    expect(process.every((c) => c.category?.slug === "creative-process")).toBe(true);
    expect(await getLatest({ category: "no-such-pillar" })).toEqual([]);
  });

  it("puts the featured story first in the hero", async () => {
    const hero = await getHeroArticles();
    if (hero.length) expect(hero[0].isFeatured).toBe(true);
  });

  it("ranks trending stories and counts public numbers", async () => {
    const trending = await getTrending(5);
    const views = trending.map((t) => t.recentViews);
    expect([...views].sort((a, b) => b - a)).toEqual(views);
    const stats = await getPublicStats();
    expect(stats.published).toBeGreaterThan(0);
  });
});

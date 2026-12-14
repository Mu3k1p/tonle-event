import Link from "next/link";
import { HomeEmpty } from "@/components/journal/HomeEmpty";
import { HeroCarousel, type HeroSlide } from "@/components/journal/home/HeroCarousel";
import { HighlightsRail } from "@/components/journal/home/HighlightsRail";
import { NewsletterCard } from "@/components/journal/home/NewsletterCard";
import { PillarChips } from "@/components/journal/home/PillarChips";
import { SideStory } from "@/components/journal/home/SideStory";
import { StoryCard, type Flag } from "@/components/journal/home/StoryCard";
import { StudioBanner } from "@/components/journal/home/StudioBanner";
import { TrendingList } from "@/components/journal/home/TrendingList";
import { WorkWithTonle } from "@/components/journal/home/WorkWithTonle";
import { compactNumber, isNew, localDigits, timeAgo } from "@/lib/journal/format";
import { getJournalLang, jlist, jt, type JournalLang } from "@/lib/journal/i18n";
import {
  getCategories, getHeroArticles, getLatest, getPublicStats, getSettings, getTrending, type Card
} from "@/lib/journal/public";

export const dynamic = "force-dynamic";

const GRID_SIZE = 6;

function pillarLabel(lang: JournalLang, card: Card): string {
  const slug = card.category?.slug ?? "";
  const label = jt(lang, `pillars.${slug}`);
  return label === `pillars.${slug}` ? card.category?.name ?? "" : label;
}

function shortMeta(lang: JournalLang, c: Card): string {
  return `${timeAgo(c.publishedAt, lang)} · ${localDigits(jt(lang, "home.minRead", { n: c.readingMinutes }), lang)}`;
}

export default async function JournalHome({ searchParams }: { searchParams: Promise<{ pillar?: string }> }) {
  const lang = await getJournalLang();
  const { pillar = "" } = await searchParams;
  const [categories, hero, latest, trending, projects, stats, settings] = await Promise.all([
    getCategories(), getHeroArticles(), getLatest({ limit: 20 }), getTrending(5),
    getLatest({ type: "project", limit: 8 }), getPublicStats(), getSettings()
  ]);

  if (!latest.length) return <div className="py-8"><HomeEmpty lang={lang} /></div>;

  const slides = (hero.length ? hero : latest).slice(0, 4);
  const taken = new Set(slides.map((s) => s.id));
  const side = latest.filter((c) => !taken.has(c.id)).slice(0, 2);
  side.forEach((c) => taken.add(c.id));

  const activePillar = categories.some((c) => c.slug === pillar) ? pillar : "";
  const grid = activePillar
    ? await getLatest({ category: activePillar, limit: GRID_SIZE })
    : latest.filter((c) => !taken.has(c.id)).slice(0, GRID_SIZE);

  const trendingIds = new Set(trending.map((t) => t.id));
  const flagFor = (c: Card): Flag =>
    trendingIds.has(c.id) ? { kind: "trending", label: jt(lang, "home.flagTrending") }
      : isNew(c.publishedAt) ? { kind: "new", label: jt(lang, "home.flagNew") } : null;

  const heroSlides: HeroSlide[] = slides.map((s) => ({
    ...s,
    pillarLabel: pillarLabel(lang, s),
    meta: [s.author ? jt(lang, "home.by", { name: s.author.name }) : "", shortMeta(lang, s)].filter(Boolean).join(" · ")
  }));
  const brandHref = settings?.brand_site_url || "/";
  const pillarChips = [{ slug: "", label: jt(lang, "home.all") }, ...categories.map((c) => ({ slug: c.slug, label: jt(lang, `pillars.${c.slug}`) }))];

  return (
    <div className="flex flex-col gap-16 pb-8 pt-2">
      {/* Hero: rotating featured stories, two more beside them */}
      <div className="grid gap-4 lg:grid-cols-[1.65fr_1fr]">
        <HeroCarousel slides={heroSlides} labels={{
          featured: jt(lang, "home.featured"), prev: jt(lang, "home.prev"), next: jt(lang, "home.next"), goTo: jt(lang, "home.goTo")
        }} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          {side.map((c) => <SideStory key={c.id} card={c} pillarLabel={pillarLabel(lang, c)} meta={shortMeta(lang, c)} />)}
        </div>
      </div>

      {/* Latest stories with pillar filters, and the sidebar */}
      <div id="latest" className="grid scroll-mt-24 gap-8 lg:grid-cols-[1fr_300px]">
        <section aria-labelledby="journal-latest" className="flex min-w-0 flex-col gap-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="journal-latest" className="text-2xl font-extrabold text-obsidian sm:text-3xl">{jt(lang, "home.latestTitle")}</h2>
              <p className="mt-1 text-sm text-obsidian/60">
                {jt(lang, "home.latestLead")} · {jt(lang, "home.updated", { time: timeAgo(latest[0].publishedAt, lang) })}
              </p>
            </div>
          </div>
          <PillarChips items={pillarChips} active={activePillar} />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {grid.map((c) => <StoryCard key={c.id} card={c} pillarLabel={pillarLabel(lang, c)} meta={shortMeta(lang, c)} flag={flagFor(c)} />)}
          </div>
          <div className="flex justify-center">
            <Link href={activePillar ? `/journal/category/${activePillar}` : "/journal/latest"}
              className="rounded-pill border border-stone bg-white px-6 py-2.5 text-sm font-semibold text-obsidian shadow-e1 transition hover:border-forest/40 hover:text-forest">
              {jt(lang, "home.loadMore")}
            </Link>
          </div>
        </section>

        <aside className="flex min-w-0 flex-col gap-4">
          <TrendingList title={jt(lang, "home.trending")} windowLabel={jt(lang, "home.trendingWindow")}
            items={trending.map((t) => ({ slug: t.slug, title: t.title, language: t.language,
              meta: `${jt(lang, "home.reads", { n: compactNumber(t.recentViews, lang) })} · ${timeAgo(t.publishedAt, lang)}` }))} />
          {settings?.newsletter_enabled !== false && (
            <NewsletterCard lang={lang} labels={{
              title: jt(lang, "home.newsletterTitle"), lead: jt(lang, "home.newsletterLead"), emailLabel: jt(lang, "home.emailLabel"),
              placeholder: jt(lang, "home.emailPlaceholder"), subscribe: jt(lang, "home.subscribe"),
              thanks: jt(lang, "home.newsletterThanks"), failed: jt(lang, "home.newsletterFailed")
            }} />
          )}
          <WorkWithTonle title={jt(lang, "home.workTitle")} body={jt(lang, "home.workBody")} cta={jt(lang, "home.workCta")} href={brandHref} />
        </aside>
      </div>

      <HighlightsRail title={jt(lang, "home.highlightsTitle")} lead={jt(lang, "home.highlightsLead")}
        labels={{ prev: jt(lang, "home.scrollPrev"), next: jt(lang, "home.scrollNext") }}
        items={projects.map((p) => ({ ...p, meta: [p.category ? pillarLabel(lang, p) : "", timeAgo(p.publishedAt, lang)].filter(Boolean).join(" · ") }))} />

      <StudioBanner title={jt(lang, "home.bannerTitle")} body={jt(lang, "home.bannerBody")} cta={jt(lang, "home.bannerCta")}
        ctaHref={brandHref} secondary={jt(lang, "home.bannerSecondary")}
        stats={[
          { value: compactNumber(stats.published, lang), label: jt(lang, "home.statPublished") },
          { value: compactNumber(stats.reads30d, lang), label: jt(lang, "home.statReads") }
        ]}
        disciplinesLabel={jt(lang, "home.disciplinesLabel")} disciplines={jlist(lang, "home.disciplines")} />
    </div>
  );
}

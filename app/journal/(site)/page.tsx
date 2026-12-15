import Link from "next/link";
import { HomeEmpty } from "@/components/journal/HomeEmpty";
import { ClosingColumns } from "@/components/journal/home/ClosingColumns";
import { LeadStory } from "@/components/journal/home/LeadStory";
import { MostRead } from "@/components/journal/home/MostRead";
import { SectionHead } from "@/components/journal/home/SectionHead";
import { StoryCard } from "@/components/journal/home/StoryCard";
import { getJournalLang, jt } from "@/lib/journal/i18n";
import { getHeroArticles, getLatest, getSettings, getTrending, type Card } from "@/lib/journal/public";

export const dynamic = "force-dynamic";

// The front page: one lead, a few headlines, columns of stories, the week's
// ranking, then recent projects. No story appears twice among the photos.
export default async function JournalHome() {
  const lang = await getJournalLang();
  const [hero, latest, trending, projects, settings] = await Promise.all([
    getHeroArticles(), getLatest({ limit: 24 }), getTrending(5), getLatest({ type: "project", limit: 6 }), getSettings()
  ]);
  if (!latest.length) return <HomeEmpty lang={lang} />;

  const lead = hero[0] ?? latest[0];
  const used = new Set([lead.id]);
  const take = (from: Card[], n: number) => {
    const out = [...new Map(from.map((c) => [c.id, c])).values()].filter((c) => !used.has(c.id)).slice(0, n);
    out.forEach((c) => used.add(c.id));
    return out;
  };
  // Projects get their own section only when there are enough to fill its row.
  const spare = projects.filter((c) => c.id !== lead.id);
  const work = spare.length >= 3 ? take(spare, 3) : [];
  const also = take([...hero, ...latest], 2);
  const rest = latest.filter((c) => !used.has(c.id));
  const columns = rest.slice(0, rest.length >= 8 ? 8 : rest.length >= 4 ? 4 : rest.length);

  return (
    <div className="flex flex-col gap-14 lg:gap-20">
      <h1 className="sr-only">TONLE JOURNAL</h1>
      <LeadStory card={lead} lang={lang} also={also} />

      {columns.length > 0 && (
        <section aria-label={jt(lang, "home.latestTitle")}>
          <div className="grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-y-12">
            {columns.map((c, i) => <StoryCard key={c.id} card={c} lang={lang} index={i} />)}
          </div>
          <Link href="/journal/latest" className="mt-8 inline-flex min-h-[44px] items-center text-[15px] text-british"><span className="jn-underline jn-underline-on">{jt(lang, "home.loadMore")}</span></Link>
        </section>
      )}

      {trending.length > 0 && (
        <section aria-labelledby="journal-most-read">
          <SectionHead id="journal-most-read" title={jt(lang, "home.trending")} note={jt(lang, "home.trendingWindow")} lang={lang} />
          <MostRead items={trending} lang={lang} />
        </section>
      )}

      {work.length > 0 && (
        <section aria-labelledby="journal-work">
          <SectionHead id="journal-work" title={jt(lang, "home.highlightsTitle")} note={jt(lang, "home.highlightsLead")} lang={lang} />
          <div className="grid gap-x-5 gap-y-10 md:grid-cols-3">
            {work.map((c, i) => <StoryCard key={c.id} card={c} lang={lang} index={i} tall />)}
          </div>
        </section>
      )}

      <ClosingColumns lang={lang} brandHref={settings?.brand_site_url || "/"} newsletter={settings?.newsletter_enabled !== false} />
    </div>
  );
}

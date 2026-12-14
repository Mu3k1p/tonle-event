import type { Metadata } from "next";
import { PageHead } from "@/components/journal/list/PageHead";
import { Pager } from "@/components/journal/list/Pager";
import { StoryGrid } from "@/components/journal/list/StoryGrid";
import { getJournalLang, jt } from "@/lib/journal/i18n";
import { countPublic, getLatest } from "@/lib/journal/public";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Latest stories", alternates: { canonical: "/journal/latest" } };

const PER_PAGE = 12;

export default async function LatestPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const lang = await getJournalLang();
  const total = Math.max(1, Math.ceil((await countPublic()) / PER_PAGE));
  const page = Math.min(total, Math.max(1, Number((await searchParams).page) || 1));
  const cards = await getLatest({ limit: PER_PAGE, offset: (page - 1) * PER_PAGE });
  return (
    <div className="flex flex-col gap-8">
      <PageHead eyebrow="TONLE JOURNAL" title={jt(lang, "list.latestTitle")} lead={jt(lang, "list.latestLead")} />
      {cards.length ? <StoryGrid cards={cards} lang={lang} /> : <p className="text-obsidian/60">{jt(lang, "list.empty")}</p>}
      <Pager lang={lang} page={page} total={total} href={(n) => (n === 1 ? "/journal/latest" : `/journal/latest?page=${n}`)} />
    </div>
  );
}

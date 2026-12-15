import type { Metadata } from "next";
import { PageHead } from "@/components/journal/list/PageHead";
import { StoryGrid } from "@/components/journal/list/StoryGrid";
import { localDigits } from "@/lib/journal/format";
import { getJournalLang, jt } from "@/lib/journal/i18n";
import { getCategories, searchArticles } from "@/lib/journal/public";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Search", robots: { index: false, follow: true } };

type Search = { q?: string; pillar?: string; tag?: string; type?: string };

export default async function SearchPage({ searchParams }: { searchParams: Promise<Search> }) {
  const lang = await getJournalLang();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 200);
  const pillar = sp.pillar ?? "";
  const tag = sp.tag ?? "";
  const categories = await getCategories();
  const active = Boolean(q || pillar || tag);
  const results = active ? await searchArticles({ q, pillar, tag, type: sp.type }) : [];
  const label = q || (tag ? `#${tag}` : jt(lang, `pillars.${pillar}`));
  return (
    <div className="flex flex-col gap-8">
      <PageHead title={jt(lang, "list.searchTitle")} lead={jt(lang, "list.searchLead")}>
        <form role="search" action="/journal/search" className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-stretch sm:gap-0">
          <label htmlFor="journal-q" className="sr-only">{jt(lang, "list.searchPlaceholder")}</label>
          <input id="journal-q" name="q" type="search" defaultValue={q} placeholder={jt(lang, "list.searchPlaceholder")} maxLength={200}
            className="min-h-[52px] min-w-0 flex-1 border-b border-obsidian bg-transparent text-xl text-obsidian placeholder:text-obsidian/55 focus:border-british focus:outline-none" />
          <select name="pillar" defaultValue={pillar} aria-label={jt(lang, "list.allPillars")}
            className="min-h-[52px] border-b border-obsidian bg-transparent pr-3 text-[15px] text-obsidian sm:px-4">
            <option value="">{jt(lang, "list.allPillars")}</option>
            {categories.map((c) => <option key={c.slug} value={c.slug}>{jt(lang, `pillars.${c.slug}`)}</option>)}
          </select>
          <button type="submit" className="jn-press min-h-[52px] bg-british px-7 text-[15px] text-ivory hover:bg-forest">{jt(lang, "list.searchButton")}</button>
        </form>
      </PageHead>
      {active && (
        <p className="text-[15px] text-obsidian/80" role="status">
          {results.length ? localDigits(jt(lang, results.length === 1 ? "list.resultsOne" : "list.results", { n: results.length, q: label }), lang) : jt(lang, "list.noResults", { q: label })}
        </p>
      )}
      {results.length > 0 && <StoryGrid cards={results} lang={lang} />}
    </div>
  );
}

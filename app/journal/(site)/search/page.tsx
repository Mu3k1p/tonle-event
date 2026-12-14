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
        <form role="search" action="/journal/search" className="mt-6 flex flex-col gap-2 sm:flex-row">
          <label htmlFor="journal-q" className="sr-only">{jt(lang, "list.searchPlaceholder")}</label>
          <input id="journal-q" name="q" type="search" defaultValue={q} placeholder={jt(lang, "list.searchPlaceholder")} maxLength={200}
            className="min-w-0 flex-1 rounded-pill bg-ivory px-5 py-3 text-sm text-obsidian placeholder:text-obsidian/40 focus:outline-none focus:ring-2 focus:ring-bronze" />
          <select name="pillar" defaultValue={pillar} aria-label={jt(lang, "list.allPillars")}
            className="rounded-pill bg-ivory px-4 py-3 text-sm text-obsidian focus:outline-none focus:ring-2 focus:ring-bronze">
            <option value="">{jt(lang, "list.allPillars")}</option>
            {categories.map((c) => <option key={c.slug} value={c.slug}>{jt(lang, `pillars.${c.slug}`)}</option>)}
          </select>
          <button type="submit" className="rounded-pill bg-bronze px-6 py-3 text-sm font-bold text-ivory hover:bg-[#8f6234]">{jt(lang, "list.searchButton")}</button>
        </form>
      </PageHead>
      {active && (
        <p className="text-sm text-obsidian/60" role="status">
          {results.length ? localDigits(jt(lang, results.length === 1 ? "list.resultsOne" : "list.results", { n: results.length, q: label }), lang) : jt(lang, "list.noResults", { q: label })}
        </p>
      )}
      {results.length > 0 && <StoryGrid cards={results} lang={lang} />}
    </div>
  );
}

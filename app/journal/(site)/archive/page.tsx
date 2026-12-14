import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/journal/list/PageHead";
import { formatDate } from "@/lib/journal/format";
import { getJournalLang, jt } from "@/lib/journal/i18n";
import { getArchive } from "@/lib/journal/public";
import { titleFont } from "@/components/journal/home/pillar";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Archive", alternates: { canonical: "/journal/archive" } };

export default async function ArchivePage() {
  const lang = await getJournalLang();
  const cards = await getArchive();
  const month = new Intl.DateTimeFormat(lang === "km" ? "km-KH" : "en-GB", { month: "long", year: "numeric", timeZone: "Asia/Phnom_Penh" });
  const groups = new Map<string, typeof cards>();
  for (const c of cards) {
    const key = month.format(new Date(c.publishedAt));
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }
  return (
    <div className="flex flex-col gap-8">
      <PageHead eyebrow="TONLE JOURNAL" title={jt(lang, "list.archiveTitle")} lead={jt(lang, "list.archiveLead")} />
      {[...groups].map(([name, items]) => (
        <section key={name} className="rounded-[1.25rem] bg-white p-6 shadow-e1 ring-1 ring-stone/60">
          <h2 className="text-lg font-extrabold text-forest">{name}</h2>
          <ul className="mt-3 divide-y divide-stone/70">
            {items.map((c) => (
              <li key={c.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
                <Link href={`/journal/article/${c.slug}`} lang={c.language} className={`${titleFont(c.language)} font-semibold text-obsidian hover:text-forest`}>{c.title}</Link>
                <span className="shrink-0 text-xs text-obsidian/50">{formatDate(c.publishedAt, lang)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!cards.length && <p className="text-obsidian/60">{jt(lang, "list.empty")}</p>}
    </div>
  );
}

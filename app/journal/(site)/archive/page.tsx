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
      <PageHead title={jt(lang, "list.archiveTitle")} lead={jt(lang, "list.archiveLead")} />
      {[...groups].map(([name, items]) => (
        <section key={name} className="grid gap-4 border-b border-obsidian pb-8 last:border-b-0 lg:grid-cols-[1fr_3fr] lg:gap-8">
          <h2 className="text-xl text-british lg:sticky lg:top-16 lg:self-start">{name}</h2>
          <ul className="divide-y divide-obsidian/20">
            {items.map((c) => (
              <li key={c.id} className="flex flex-col gap-1 py-3.5 first:pt-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
                <Link href={`/journal/article/${c.slug}`} lang={c.language} className={`${titleFont(c.language)} text-lg leading-snug text-obsidian`}><span className="jn-underline">{c.title}</span></Link>
                <span className="shrink-0 text-[13px] text-obsidian/75">{formatDate(c.publishedAt, lang)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!cards.length && <p className="text-obsidian/60">{jt(lang, "list.empty")}</p>}
    </div>
  );
}

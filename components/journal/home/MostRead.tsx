import Link from "next/link";
import { compactNumber, localDigits } from "@/lib/journal/format";
import { jt, type JournalLang } from "@/lib/journal/i18n";
import type { Card } from "@/lib/journal/public";
import { titleFont } from "./pillar";

/** The week's ranking, set as newspaper columns divided by rules. */
export function MostRead({ items, lang }: { items: (Card & { recentViews: number })[]; lang: JournalLang }) {
  return (
    <ol className="grid sm:grid-cols-2 lg:grid-cols-5">
      {items.map((c, i) => (
        <li key={c.id} className="jn-scroll flex gap-4 border-b border-obsidian/20 py-4 last:border-b-0 lg:flex-col lg:gap-3 lg:border-b-0 lg:border-l lg:px-5 lg:py-0 lg:first:border-l-0 lg:first:pl-0 lg:last:pr-0">
          <span aria-hidden className={`w-9 shrink-0 text-british lg:w-auto ${lang === "km" ? "font-khmer text-4xl leading-tight" : "font-accent text-5xl italic leading-none"}`}>{localDigits(String(i + 1), lang)}</span>
          <div className="flex flex-col gap-1.5">
            <Link href={`/journal/article/${c.slug}`} lang={c.language} className={`${titleFont(c.language)} text-base leading-snug text-obsidian`}>
              <span className="jn-underline">{c.title}</span>
            </Link>
            <p className="text-[13px] text-obsidian/75">{jt(lang, "home.reads", { n: compactNumber(c.recentViews, lang) })}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

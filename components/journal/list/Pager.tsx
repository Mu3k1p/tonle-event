import Link from "next/link";
import { localDigits } from "@/lib/journal/format";
import { jt, type JournalLang } from "@/lib/journal/i18n";

export function Pager({ lang, page, total, href }: { lang: JournalLang; page: number; total: number; href: (n: number) => string }) {
  if (total <= 1) return null;
  const btn = "rounded-pill border border-stone bg-white px-5 py-2 text-sm font-semibold text-obsidian shadow-e1 hover:border-forest/40 hover:text-forest";
  return (
    <nav aria-label="Pages" className="flex items-center justify-center gap-3">
      {page > 1 ? <Link className={btn} href={href(page - 1)} rel="prev">← {jt(lang, "list.prev")}</Link> : <span />}
      <span className="text-sm text-obsidian/60">{localDigits(jt(lang, "list.page", { n: page, total }), lang)}</span>
      {page < total ? <Link className={btn} href={href(page + 1)} rel="next">{jt(lang, "list.next")} →</Link> : <span />}
    </nav>
  );
}

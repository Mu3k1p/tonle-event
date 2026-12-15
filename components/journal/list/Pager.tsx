import Link from "next/link";
import { localDigits } from "@/lib/journal/format";
import { jt, type JournalLang } from "@/lib/journal/i18n";

export function Pager({ lang, page, total, href }: { lang: JournalLang; page: number; total: number; href: (n: number) => string }) {
  if (total <= 1) return null;
  const btn = "flex min-h-[44px] items-center text-[15px] text-british";
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-3 border-t border-obsidian pt-3">
      {page > 1 ? <Link className={btn} href={href(page - 1)} rel="prev"><span className="jn-underline jn-underline-on">{jt(lang, "list.prev")}</span></Link> : <span />}
      <span className="text-[13px] text-obsidian/75">{localDigits(jt(lang, "list.page", { n: page, total }), lang)}</span>
      {page < total ? <Link className={btn} href={href(page + 1)} rel="next"><span className="jn-underline jn-underline-on">{jt(lang, "list.next")}</span></Link> : <span />}
    </nav>
  );
}

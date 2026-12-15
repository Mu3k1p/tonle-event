import Link from "next/link";
import { formatLongDate } from "@/lib/journal/format";
import { jt, type JournalLang } from "@/lib/journal/i18n";
import { MenuBar } from "./MenuBar";

/** Newspaper masthead: date line, wordmark, and the river line that runs under it ("tonle" is river). */
export function JournalHeader({ lang, brandHref }: { lang: JournalLang; brandHref: string }) {
  return (
    <header className="border-t border-obsidian">
      <MenuBar date={formatLongDate(new Date(), lang)} menu={jt(lang, "home.menu")} close={jt(lang, "home.close")} search={jt(lang, "nav.search")}
        links={[
          { href: "/journal", label: jt(lang, "nav.journal") }, { href: "/journal/latest", label: jt(lang, "nav.latest") },
          { href: "/journal/archive", label: jt(lang, "nav.archive") }, { href: "/journal/about", label: jt(lang, "nav.about") },
          { href: "/journal#newsletter", label: jt(lang, "nav.subscribe") }, { href: brandHref, label: "TONLE" }
        ]} />
      <div className="flex justify-center pb-3 pt-6 sm:pb-4 sm:pt-8">
        <Link href="/journal" aria-label="TONLE JOURNAL" className="jn-enter flex items-baseline gap-[0.16em] text-[3.1rem] leading-none text-forest sm:text-[5.2rem] lg:text-[6.4rem]">
          <span className="font-latin font-extrabold tracking-[-0.07em]">TONLE</span>
          <span className="font-accent text-[1.12em] italic tracking-[-0.03em]">Journal</span>
        </Link>
      </div>
      <svg aria-hidden viewBox="0 0 1200 14" preserveAspectRatio="none" className="jn-river mb-2 block h-3.5 w-full text-bronze" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path vectorEffect="non-scaling-stroke" d="M0 7C60 1 110 1 170 7S290 13 350 7 470 1 530 7s120 6 180 0 120-6 180 0 120 6 180 0 90-5 130-1" />
        <path vectorEffect="non-scaling-stroke" opacity=".45" d="M0 11C60 5 110 5 170 10s120 5 180 0 120-5 180 0 120 5 180 0 120-5 180 0 120 5 180 0 90-4 130-1" />
      </svg>
    </header>
  );
}

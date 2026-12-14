import Link from "next/link";
import { jt, type JournalLang } from "@/lib/journal/i18n";
import { JournalLanguageToggle } from "./JournalLanguageToggle";

export function JournalHeader({ lang }: { lang: JournalLang }) {
  return (
    <header className="sticky top-0 z-30 border-b border-stone/70 bg-ivory/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2">
        <Link href="/journal" className="tap inline-flex items-center gap-2.5" aria-label="TONLE JOURNAL">
          <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-forest text-sm font-extrabold text-ivory">T</span>
          <span className="flex flex-col leading-none">
            <span className="text-sm font-extrabold tracking-[0.25em] text-forest">TONLE</span>
            <span className="mt-0.5 text-[9px] font-semibold tracking-[0.35em] text-bronze">JOURNAL</span>
          </span>
        </Link>
        <nav className="flex items-center gap-1 text-sm" aria-label="Main">
          <Link href="/journal/latest" className="tap hidden items-center px-3 font-medium text-obsidian/70 hover:text-forest sm:inline-flex">
            {jt(lang, "nav.latest")}
          </Link>
          <Link href="/journal/about" className="tap hidden items-center px-3 font-medium text-obsidian/70 hover:text-forest sm:inline-flex">
            {jt(lang, "nav.about")}
          </Link>
          <Link href="/journal/search" aria-label={jt(lang, "nav.search")}
            className="tap inline-flex w-10 items-center justify-center rounded-full text-obsidian/70 hover:bg-stone/50 hover:text-forest">
            <svg aria-hidden viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          </Link>
          <JournalLanguageToggle className="border-stone text-forest hover:border-forest/40" />
          <Link href="/journal#latest" className="ml-1 hidden rounded-pill bg-forest px-4 py-2 text-xs font-bold text-ivory transition hover:bg-british md:inline-flex">
            {jt(lang, "nav.subscribe")}
          </Link>
        </nav>
      </div>
    </header>
  );
}

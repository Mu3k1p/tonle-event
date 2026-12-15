"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { JournalLanguageToggle } from "./JournalLanguageToggle";

type Item = { href: string; label: string };

/** Top line of the masthead: the date, the language, search, and a menu that folds open beneath. */
export function MenuBar({ date, menu, close, search, links }: { date: string; menu: string; close: string; search: string; links: Item[] }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);
  return (
    <div className="border-b-2 border-obsidian">
      <div className="flex min-h-[48px] items-center justify-between gap-4 text-sm">
        <p className="truncate">{date}</p>
        <div className="flex shrink-0 items-center gap-1 sm:gap-3">
          <JournalLanguageToggle className="!rounded-none !border-0 !px-2 text-obsidian hover:text-british" />
          <button ref={button} type="button" aria-expanded={open} aria-controls="journal-menu" onClick={() => setOpen(!open)} className="flex min-h-[48px] items-center gap-2 px-2 hover:text-british">
            {open ? close : menu}
            <svg aria-hidden viewBox="0 0 12 12" className={`h-3 w-3 transition-transform duration-200 ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.6"><path d="m2 4 4 4 4-4" /></svg>
          </button>
          <Link href="/journal/search" aria-label={search} className="grid h-12 w-10 place-items-center hover:text-british">
            <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7" /><path d="m20.5 20.5-4.5-4.5" /></svg>
          </Link>
        </div>
      </div>
      <div id="journal-menu" className="jn-panel" data-open={open}>
        <div>
          <ul className="grid border-t border-obsidian/20 py-3 sm:grid-cols-3 lg:grid-cols-6">
            {links.map((l) => (
              <li key={l.href}><Link href={l.href} onClick={() => setOpen(false)} className="flex min-h-[44px] items-center text-[15px]"><span className="jn-underline">{l.label}</span></Link></li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

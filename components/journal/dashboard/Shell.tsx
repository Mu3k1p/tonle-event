"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { JournalLanguageToggle } from "@/components/journal/JournalLanguageToggle";
import { useT, type Pair } from "@/lib/journal/dash-i18n";
import type { JournalRole } from "@/lib/journal/workflow";

type Item = { href: string; label: Pair; roles: JournalRole[]; icon: string; exact?: boolean };

const NAV: { group?: Pair; items: Item[] }[] = [
  { items: [{ href: "/journal/dashboard", label: { km: "ទិដ្ឋភាពទូទៅ", en: "Overview" }, roles: ["admin", "editor", "author", "analyst"], icon: "◧", exact: true }] },
  {
    group: { km: "ខ្លឹមសារ", en: "Content" },
    items: [
      { href: "/journal/dashboard/articles", label: { km: "អត្ថបទ", en: "Articles" }, roles: ["admin", "editor", "author"], icon: "▤" },
      { href: "/journal/dashboard/media", label: { km: "បណ្ណាល័យរូបភាព", en: "Media library" }, roles: ["admin", "editor", "author"], icon: "▣" },
      { href: "/journal/dashboard/pillars", label: { km: "ប្រធានបទ", en: "Pillars" }, roles: ["admin", "editor"], icon: "◆" },
      { href: "/journal/dashboard/tags", label: { km: "ស្លាក", en: "Tags" }, roles: ["admin", "editor"], icon: "#" },
      { href: "/journal/dashboard/authors", label: { km: "អ្នកនិពន្ធ", en: "Authors" }, roles: ["admin", "editor", "author"], icon: "✎" },
      { href: "/journal/dashboard/pages", label: { km: "ទំព័រ", en: "Pages" }, roles: ["admin", "editor"], icon: "❏" }
    ]
  },
  {
    group: { km: "អ្នកអាន", en: "Readers" },
    items: [
      { href: "/journal/dashboard/statistics", label: { km: "ស្ថិតិ", en: "Statistics" }, roles: ["admin", "editor", "analyst"], icon: "▥" },
      { href: "/journal/dashboard/newsletter", label: { km: "ព្រឹត្តិប័ត្រ", en: "Newsletter" }, roles: ["admin", "editor"], icon: "✉" }
    ]
  },
  {
    group: { km: "ការគ្រប់គ្រង", en: "Manage" },
    items: [
      { href: "/journal/dashboard/activity", label: { km: "សកម្មភាព", en: "Activity" }, roles: ["admin", "editor"], icon: "↻" },
      { href: "/journal/dashboard/team", label: { km: "ក្រុមការងារ", en: "Team" }, roles: ["admin"], icon: "☺" },
      { href: "/journal/dashboard/settings", label: { km: "ការកំណត់", en: "Settings" }, roles: ["admin"], icon: "⚙" }
    ]
  }
];

const ROLE: Record<JournalRole, Pair> = {
  admin: { km: "អ្នកគ្រប់គ្រង", en: "Admin" }, editor: { km: "អ្នកនិពន្ធនាយក", en: "Editor" },
  author: { km: "អ្នកនិពន្ធ", en: "Author" }, analyst: { km: "អ្នកវិភាគ", en: "Analyst" }
};

export function Shell({ role, name, children }: { role: JournalRole; name: string; children: ReactNode }) {
  const t = useT();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const active = (it: Item) => (it.exact ? path === it.href : path === it.href || path.startsWith(`${it.href}/`));

  const nav = (
    <nav aria-label="Dashboard" className="flex flex-col gap-6">
      {NAV.map((g, i) => {
        const items = g.items.filter((it) => it.roles.includes(role));
        if (!items.length) return null;
        return (
          <div key={i} className="flex flex-col gap-1">
            {g.group && <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-ivory/40">{t(g.group)}</p>}
            {items.map((it) => (
              <Link key={it.href} href={it.href} onClick={() => setOpen(false)} aria-current={active(it) ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${active(it) ? "bg-ivory text-forest" : "text-ivory/75 hover:bg-ivory/10 hover:text-ivory"}`}>
                <span aria-hidden className="w-4 text-center">{it.icon}</span>{t(it.label)}
              </Link>
            ))}
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-dvh bg-[#F4F2EC] lg:grid lg:grid-cols-[248px_1fr]">
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col gap-6 bg-forest p-4 transition-transform lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <Link href="/journal/dashboard" className="flex items-center gap-2.5 px-2 pt-1">
          <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-ivory text-sm font-extrabold text-forest">T</span>
          <span className="flex flex-col leading-none">
            <span className="text-sm font-extrabold tracking-[0.25em] text-ivory">TONLE</span>
            <span className="mt-0.5 text-[9px] font-semibold tracking-[0.35em] text-bronze">JOURNAL</span>
          </span>
        </Link>
        <Link href="/journal/dashboard/articles/new" onClick={() => setOpen(false)}
          className={`flex items-center justify-center gap-2 rounded-xl bg-bronze px-3 py-2.5 text-sm font-bold text-ivory hover:bg-[#8f6234] ${role === "analyst" ? "hidden" : ""}`}>
          + {t({ km: "អត្ថបទថ្មី", en: "New article" })}
        </Link>
        <div className="flex-1 overflow-y-auto">{nav}</div>
        <div className="flex flex-col gap-3 border-t border-ivory/10 pt-4">
          <div className="px-2">
            <p className="truncate text-sm font-semibold text-ivory">{name}</p>
            <p className="text-xs text-bronze">{t(ROLE[role])}</p>
          </div>
          <div className="flex items-center gap-2 px-1">
            <JournalLanguageToggle />
            <a href="/journal" target="_blank" className="text-xs text-ivory/60 hover:text-ivory">{t({ km: "មើលគេហទំព័រ ↗", en: "View site ↗" })}</a>
            <button type="button" className="ml-auto text-xs text-ivory/60 hover:text-ivory"
              onClick={async () => { await fetch("/api/journal/auth/logout", { method: "POST" }); router.replace("/journal/login"); router.refresh(); }}>
              {t({ km: "ចាកចេញ", en: "Sign out" })}
            </button>
          </div>
        </div>
      </aside>
      {open && <button aria-label="Close menu" className="fixed inset-0 z-30 bg-obsidian/40 lg:hidden" onClick={() => setOpen(false)} />}
      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-stone/70 bg-[#F4F2EC]/90 px-4 py-3 backdrop-blur lg:hidden">
          <button type="button" aria-label="Open menu" onClick={() => setOpen(true)} className="grid h-9 w-9 place-items-center rounded-lg border border-stone bg-white text-forest">☰</button>
          <span className="text-sm font-extrabold tracking-[0.2em] text-forest">TONLE <span className="text-bronze">JOURNAL</span></span>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 sm:py-8">{children}</main>
      </div>
    </div>
  );
}

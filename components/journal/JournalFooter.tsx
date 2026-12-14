import Link from "next/link";
import { jt, type JournalLang } from "@/lib/journal/i18n";
import type { Category, PublicSettings } from "@/lib/journal/public";

export function JournalFooter({ lang, categories, settings }: { lang: JournalLang; categories: Category[]; settings: PublicSettings | null }) {
  const year = new Date().getFullYear();
  const social = [
    { label: "Instagram", short: "IG", href: settings?.instagram_url },
    { label: "Facebook", short: "FB", href: settings?.facebook_url },
    { label: "LinkedIn", short: "IN", href: settings?.linkedin_url },
    { label: "YouTube", short: "YT", href: settings?.youtube_url },
    { label: "TikTok", short: "TT", href: settings?.tiktok_url }
  ].filter((s) => s.href);
  const col = "flex flex-col gap-2 text-sm text-obsidian/70";
  const head = "mb-1 text-xs font-bold uppercase tracking-wider text-obsidian";
  return (
    <footer className="mt-16 border-t border-stone bg-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-forest text-sm font-extrabold text-ivory">T</span>
            <span className="text-sm font-extrabold tracking-[0.25em] text-forest">TONLE <span className="text-bronze">JOURNAL</span></span>
          </div>
          <p className="mt-4 max-w-xs text-sm text-obsidian/60">{settings?.publication_description || jt(lang, "footer.description")}</p>
        </div>
        <nav aria-label={jt(lang, "footerCols.pillars")} className={col}>
          <p className={head}>{jt(lang, "footerCols.pillars")}</p>
          {categories.map((c) => (
            <Link key={c.slug} href={`/journal/category/${c.slug}`} className="hover:text-forest">{jt(lang, `pillars.${c.slug}`)}</Link>
          ))}
        </nav>
        <nav aria-label={jt(lang, "footerCols.journal")} className={col}>
          <p className={head}>{jt(lang, "footerCols.journal")}</p>
          <Link href="/journal/latest" className="hover:text-forest">{jt(lang, "nav.latest")}</Link>
          <Link href="/journal/archive" className="hover:text-forest">{jt(lang, "nav.archive")}</Link>
          <Link href="/journal/about" className="hover:text-forest">{jt(lang, "nav.about")}</Link>
          <Link href="/journal/privacy" className="hover:text-forest">{jt(lang, "nav.privacy")}</Link>
          <a href="/journal/feed.xml" className="hover:text-forest">{jt(lang, "footerCols.rss")}</a>
        </nav>
        {social.length > 0 && (
          <div className={col}>
            <p className={head}>{jt(lang, "footerCols.follow")}</p>
            <div className="flex flex-wrap gap-2">
              {social.map((s) => (
                <a key={s.label} href={s.href} aria-label={s.label} rel="noopener noreferrer" target="_blank"
                  className="grid h-9 w-9 place-items-center rounded-full border border-stone text-[11px] font-bold text-forest hover:border-forest/40">{s.short}</a>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="border-t border-stone/70 px-4 py-5 text-center text-xs text-obsidian/50">
        <p>© {year} TONLE. {jt(lang, "footer.rights")}</p>
        <p className="mt-1">{jt(lang, "footer.poweredBy")}</p>
      </div>
    </footer>
  );
}

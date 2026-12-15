import Link from "next/link";
import { jt, type JournalLang } from "@/lib/journal/i18n";
import type { Category, PublicSettings } from "@/lib/journal/public";
import { pillarName } from "./home/pillar";

export function JournalFooter({ lang, categories, settings }: { lang: JournalLang; categories: Category[]; settings: PublicSettings | null }) {
  const year = new Date().getFullYear();
  const social = [
    { label: "Instagram", href: settings?.instagram_url }, { label: "Facebook", href: settings?.facebook_url },
    { label: "LinkedIn", href: settings?.linkedin_url }, { label: "YouTube", href: settings?.youtube_url }, { label: "TikTok", href: settings?.tiktok_url }
  ].filter((s): s is { label: string; href: string } => Boolean(s.href));
  const row = "flex min-h-[40px] items-center text-[15px] text-ivory/85 hover:text-ivory";
  const head = "mb-1 text-[13px] text-ivory/70";
  return (
    <footer className="bg-forest px-5 text-ivory sm:px-10 lg:px-16">
      <div className="grid gap-x-8 gap-y-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div>
          <p className="flex items-baseline gap-[0.16em] text-4xl leading-none">
            <span className="font-latin font-extrabold tracking-[-0.07em]">TONLE</span><span className="font-accent text-[1.12em] italic">Journal</span>
          </p>
          <p className="mt-4 max-w-[34ch] text-[15px] leading-relaxed text-ivory/80">{settings?.publication_description || jt(lang, "footer.description")}</p>
        </div>
        <nav aria-label={jt(lang, "footerCols.pillars")}>
          <p className={head}>{jt(lang, "footerCols.pillars")}</p>
          {categories.map((c) => <Link key={c.slug} href={`/journal/category/${c.slug}`} className={row}><span className="jn-underline">{pillarName(lang, c)}</span></Link>)}
        </nav>
        <nav aria-label={jt(lang, "footerCols.journal")}>
          <p className={head}>{jt(lang, "footerCols.journal")}</p>
          {([["latest", "nav.latest"], ["archive", "nav.archive"], ["about", "nav.about"], ["privacy", "nav.privacy"]] as const).map(([slug, key]) => (
            <Link key={slug} href={`/journal/${slug}`} className={row}><span className="jn-underline">{jt(lang, key)}</span></Link>
          ))}
          <a href="/journal/feed.xml" className={row}><span className="jn-underline">{jt(lang, "footerCols.rss")}</span></a>
        </nav>
        {social.length > 0 && (
          <div>
            <p className={head}>{jt(lang, "footerCols.follow")}</p>
            {social.map((s) => <a key={s.label} href={s.href} rel="noopener noreferrer" target="_blank" className={row}><span className="jn-underline">{s.label}</span></a>)}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-1 border-t border-ivory/25 py-5 text-[13px] text-ivory/70 sm:flex-row sm:justify-between">
        <p>© {year} TONLE. {jt(lang, "footer.rights")}</p>
        <p>{jt(lang, "footer.poweredBy")}</p>
      </div>
    </footer>
  );
}

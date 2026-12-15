import Link from "next/link";
import { jt, type JournalLang } from "@/lib/journal/i18n";
import type { Card } from "@/lib/journal/public";
import { Photo } from "./Photo";
import { StoryMeta } from "./StoryMeta";
import { titleFont } from "./pillar";

/** The main story: photo on the left half, words on the right. `also` adds text-only headlines below. */
export function LeadStory({ card, lang, also = [], as: Heading = "h2" }: { card: Card; lang: JournalLang; also?: Card[]; as?: "h1" | "h2" }) {
  return (
    <section className="grid gap-6 lg:grid-cols-2 lg:gap-8">
      <div className="jn-story relative">
        <Link href={`/journal/article/${card.slug}`} tabIndex={-1} aria-hidden="true">
          <Photo img={card.cover} ratio="aspect-[3/2] lg:aspect-[22/15]" sizes="(min-width: 1024px) 600px, 100vw" eager wipe />
        </Link>
      </div>
      <div className="flex flex-col justify-between gap-8">
        <div className="jn-enter flex flex-col gap-4">
          <Heading lang={card.language} className={`${titleFont(card.language)} text-balance text-[2.1rem] leading-[1.06] text-obsidian sm:text-5xl`}>
            <Link href={`/journal/article/${card.slug}`} className="jn-underline">{card.title}</Link>
          </Heading>
          <StoryMeta card={card} lang={lang} spread={false} />
          {card.excerpt && <p lang={card.language} className="max-w-[54ch] text-[17px] leading-relaxed text-obsidian/85">{card.excerpt}</p>}
          {card.author && <p className="text-[13px] text-obsidian/75">{jt(lang, "home.by", { name: card.author.name })}</p>}
        </div>
        {also.length > 0 && (
          <div>
            <h2 className="jn-enter border-t border-obsidian pt-2.5 text-[13px] text-obsidian/75">{jt(lang, "home.also")}</h2>
            <ul>
              {also.map((c) => (
                <li key={c.id} className="jn-enter border-b border-obsidian/20 py-3 last:border-b-0 last:pb-0">
                  <Link href={`/journal/article/${c.slug}`} lang={c.language} className={`${titleFont(c.language)} text-lg leading-snug text-obsidian`}>
                    <span className="jn-underline">{c.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

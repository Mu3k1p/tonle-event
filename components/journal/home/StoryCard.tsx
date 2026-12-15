import Link from "next/link";
import type { CSSProperties } from "react";
import type { JournalLang } from "@/lib/journal/i18n";
import type { Card } from "@/lib/journal/public";
import { Photo } from "./Photo";
import { StoryMeta } from "./StoryMeta";
import { titleFont } from "./pillar";

/** One story in a column: photo, date and pillar, headline. No box around it. */
export function StoryCard({ card, lang, index = 0, tall = false }: { card: Card; lang: JournalLang; index?: number; tall?: boolean }) {
  return (
    <article className="jn-story jn-scroll relative flex flex-col gap-3" style={{ "--i": index % 4 } as CSSProperties}>
      <Photo img={card.cover} ratio={tall ? "aspect-[4/5]" : "aspect-[3/2]"}
        sizes={tall ? "(min-width: 768px) 31vw, 100vw" : "(min-width: 1024px) 23vw, (min-width: 640px) 46vw, 100vw"} />
      <StoryMeta card={card} lang={lang} />
      <h3 lang={card.language} className={`${titleFont(card.language)} ${tall ? "text-2xl leading-[1.15]" : "text-[19px] leading-[1.25]"} text-obsidian`}>
        <Link href={`/journal/article/${card.slug}`} className="after:absolute after:inset-0"><span className="jn-underline">{card.title}</span></Link>
      </h3>
    </article>
  );
}

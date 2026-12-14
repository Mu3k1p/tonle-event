import Link from "next/link";
import type { Card } from "@/lib/journal/public";
import { Chip } from "./Chip";
import { CoverImage } from "./CoverImage";
import { titleFont } from "./pillar";

export function SideStory({ card, pillarLabel, meta }: { card: Card; pillarLabel: string; meta: string }) {
  return (
    <article className="group relative isolate h-[200px] overflow-hidden rounded-[1.25rem] bg-forest shadow-e2 sm:h-[232px]">
      <CoverImage img={card.cover} sizes="(min-width: 1024px) 35vw, 100vw" eager className="absolute inset-0 h-full w-full transition duration-500 group-hover:scale-105" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-forest via-forest/50 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-5">
        <Chip slug={card.category?.slug} label={pillarLabel} className="self-start" />
        <h3 className={`${titleFont(card.language)} line-clamp-2 text-lg font-bold leading-snug text-ivory`}>
          <Link href={`/journal/article/${card.slug}`} className="after:absolute after:inset-0 focus-visible:underline">{card.title}</Link>
        </h3>
        <p className="text-xs text-ivory/70">{meta}</p>
      </div>
    </article>
  );
}

import Link from "next/link";
import type { Card } from "@/lib/journal/public";
import { Chip } from "./Chip";
import { CoverImage } from "./CoverImage";
import { titleFont } from "./pillar";

export type Flag = { kind: "trending" | "new"; label: string } | null;

export function StoryCard({ card, pillarLabel, meta, flag }: { card: Card; pillarLabel: string; meta: string; flag: Flag }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[1.25rem] bg-white shadow-e2 ring-1 ring-stone/60 transition hover:-translate-y-0.5 hover:shadow-e3">
      <div className="relative aspect-[16/11] overflow-hidden bg-stone">
        <CoverImage img={card.cover} sizes="(min-width: 1024px) 22vw, (min-width: 640px) 45vw, 100vw" className="h-full w-full transition duration-500 group-hover:scale-105" />
        <Chip slug={card.category?.slug} label={pillarLabel} className="absolute left-3 top-3 shadow-e1" />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <h3 className={`${titleFont(card.language)} line-clamp-2 text-[15px] font-bold leading-snug text-obsidian`}>
          <Link href={`/journal/article/${card.slug}`} className="after:absolute after:inset-0 focus-visible:underline">{card.title}</Link>
        </h3>
        <div className="mt-auto flex items-center justify-between gap-2 text-[11px] text-obsidian/60">
          <span>{meta}</span>
          {flag && (
            <span className={`inline-flex items-center gap-1 font-semibold ${flag.kind === "trending" ? "text-bronze" : "text-british"}`}>
              <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${flag.kind === "trending" ? "bg-bronze" : "bg-british"}`} />
              {flag.label}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

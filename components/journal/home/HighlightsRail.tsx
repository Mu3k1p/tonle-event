"use client";

import Link from "next/link";
import { useRef } from "react";
import type { Card } from "@/lib/journal/public";
import { CoverImage } from "./CoverImage";
import { titleFont } from "./pillar";

export type Highlight = Card & { meta: string };

export function HighlightsRail({ title, lead, items, labels }: {
  title: string; lead: string; items: Highlight[]; labels: { prev: string; next: string };
}) {
  const rail = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => rail.current?.scrollBy({ left: dir * rail.current.clientWidth * 0.8, behavior: "smooth" });
  if (!items.length) return null;
  return (
    <section aria-labelledby="journal-highlights" className="flex min-w-0 flex-col gap-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 id="journal-highlights" className="text-2xl font-extrabold text-obsidian sm:text-3xl">{title}</h2>
          <p className="mt-1 text-sm text-obsidian/60">{lead}</p>
        </div>
        <div className="flex gap-2">
          {[{ l: labels.prev, d: -1, i: "‹" }, { l: labels.next, d: 1, i: "›" }].map((b) => (
            <button key={b.d} type="button" aria-label={b.l} onClick={() => scroll(b.d)}
              className="grid h-9 w-9 place-items-center rounded-full border border-stone bg-white text-lg text-forest shadow-e1 transition hover:border-forest/40">
              <span aria-hidden>{b.i}</span>
            </button>
          ))}
        </div>
      </div>
      <div ref={rail} className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:px-0">
        {items.map((it) => (
          <article key={it.id} className="group relative isolate h-[190px] w-[78%] shrink-0 snap-start overflow-hidden rounded-[1.25rem] bg-forest shadow-e2 sm:w-[300px]">
            <CoverImage img={it.cover} sizes="300px" className="absolute inset-0 h-full w-full transition duration-500 group-hover:scale-105" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-forest/95 via-forest/30 to-transparent" />
            <span aria-hidden className="absolute left-1/2 top-[38%] grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-ivory text-sm text-bronze shadow-e3 transition group-hover:scale-110">
              ↗
            </span>
            <div className="absolute inset-x-0 bottom-0 p-4">
              <h3 className={`${titleFont(it.language)} line-clamp-1 text-sm font-bold text-ivory`}>
                <Link href={`/journal/article/${it.slug}`} className="after:absolute after:inset-0 focus-visible:underline">{it.title}</Link>
              </h3>
              <p className="mt-0.5 text-[11px] text-ivory/70">{it.meta}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

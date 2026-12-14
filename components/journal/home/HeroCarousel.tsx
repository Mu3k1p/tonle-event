"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Card } from "@/lib/journal/public";
import { Chip } from "./Chip";
import { CoverImage } from "./CoverImage";
import { titleFont } from "./pillar";

export type HeroSlide = Card & { pillarLabel: string; meta: string };
type Labels = { featured: string; prev: string; next: string; goTo: string };

export function HeroCarousel({ slides, labels }: { slides: HeroSlide[]; labels: Labels }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = slides.length;
  const go = useCallback((i: number) => setIndex(((i % count) + count) % count), [count]);

  useEffect(() => {
    if (paused || count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setIndex((i) => (i + 1) % count), 7000);
    return () => window.clearInterval(t);
  }, [paused, count]);

  return (
    <section
      aria-roledescription="carousel"
      className="relative isolate h-[420px] overflow-hidden rounded-[1.5rem] bg-forest shadow-e3 sm:h-[480px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {slides.map((s, i) => (
        <article
          key={s.id}
          aria-roledescription="slide"
          aria-hidden={i !== index}
          className={`absolute inset-0 transition-opacity duration-700 ${i === index ? "opacity-100" : "pointer-events-none opacity-0"}`}
        >
          <CoverImage img={s.cover} sizes="(min-width: 1024px) 60vw, 100vw" eager={i === 0} className="absolute inset-0 h-full w-full" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-forest via-forest/45 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 p-6 pb-16 sm:p-8 sm:pb-16">
            <div className="flex flex-wrap gap-2">
              <Chip slug={s.category?.slug} label={s.pillarLabel} />
              {s.isFeatured && <span className="rounded-pill bg-ivory/15 px-2.5 py-1 text-[10px] font-semibold text-ivory backdrop-blur">{labels.featured}</span>}
            </div>
            <h2 className={`${titleFont(s.language)} max-w-2xl text-3xl font-extrabold leading-[1.1] text-ivory sm:text-5xl`}>
              <Link href={`/journal/article/${s.slug}`} tabIndex={i === index ? 0 : -1} className="after:absolute after:inset-0 focus-visible:underline">
                {s.title}
              </Link>
            </h2>
            <p className="line-clamp-2 max-w-xl text-sm text-ivory/80 sm:text-base">{s.excerpt}</p>
            <p className="text-xs text-ivory/70">{s.meta}</p>
          </div>
        </article>
      ))}

      {count > 1 && (
        <div className="absolute inset-x-6 bottom-5 z-10 flex items-center justify-between sm:inset-x-8">
          <div className="flex gap-2">
            {[{ l: labels.prev, d: -1, icon: "‹" }, { l: labels.next, d: 1, icon: "›" }].map((b) => (
              <button key={b.d} type="button" aria-label={b.l} onClick={() => go(index + b.d)}
                className="grid h-9 w-9 place-items-center rounded-full bg-ivory/90 text-lg text-forest shadow-e2 transition hover:bg-ivory">
                <span aria-hidden>{b.icon}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            {slides.map((s, i) => (
              <button key={s.id} type="button" aria-label={labels.goTo.replace("{n}", String(i + 1))} aria-current={i === index}
                onClick={() => go(i)}
                className={`h-1.5 rounded-pill transition-all ${i === index ? "w-6 bg-ivory" : "w-1.5 bg-ivory/50 hover:bg-ivory/80"}`} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

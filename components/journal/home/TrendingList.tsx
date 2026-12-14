import Link from "next/link";
import { titleFont } from "./pillar";

export type TrendingItem = { slug: string; title: string; language: "km" | "en"; meta: string };

export function TrendingList({ title, windowLabel, items }: { title: string; windowLabel: string; items: TrendingItem[] }) {
  if (!items.length) return null;
  return (
    <section className="rounded-[1.25rem] bg-white p-5 shadow-e2 ring-1 ring-stone/60">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-extrabold text-obsidian">{title}</h2>
        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-bronze">
          <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-bronze" />{windowLabel}
        </span>
      </div>
      <ol className="mt-4 flex flex-col gap-4">
        {items.map((it, i) => (
          <li key={it.slug} className="flex gap-3">
            <span aria-hidden className="w-5 shrink-0 text-xl font-extrabold leading-none text-stone">{i + 1}</span>
            <div className="min-w-0">
              <Link href={`/journal/article/${it.slug}`} className={`${titleFont(it.language)} line-clamp-2 text-sm font-bold leading-snug text-obsidian hover:text-forest`}>
                {it.title}
              </Link>
              <p className="mt-0.5 text-[11px] text-obsidian/50">{it.meta}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

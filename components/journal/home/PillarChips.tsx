import Link from "next/link";

export function PillarChips({ items, active, hrefFor }: { items: { slug: string; label: string }[]; active: string; hrefFor?: (slug: string) => string }) {
  return (
    <nav aria-label="Pillars" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:justify-end sm:overflow-visible sm:px-0">
      {items.map((it) => {
        const on = it.slug === active;
        const href = hrefFor ? hrefFor(it.slug) : it.slug ? `/journal?pillar=${it.slug}#latest` : "/journal#latest";
        return (
          <Link key={it.slug || "all"} href={href} scroll={false} aria-current={on ? "page" : undefined}
            className={`shrink-0 whitespace-nowrap rounded-pill border px-3.5 py-1.5 text-xs font-medium transition ${
              on ? "border-forest bg-forest text-ivory" : "border-stone bg-white text-obsidian/80 hover:border-forest/40 hover:text-forest"}`}>
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** The five pillars between two rules. Stays at the top while reading; scrolls sideways on phones. */
export function PillarNav({ items, label }: { items: { slug: string; label: string }[]; label: string }) {
  const path = usePathname();
  return (
    <nav aria-label={label} className="sticky top-0 z-30 border-y border-obsidian bg-ivory">
      <ul className="flex gap-7 overflow-x-auto [scrollbar-width:none] lg:justify-between lg:gap-4">
        {items.map((p) => {
          const href = `/journal/category/${p.slug}`;
          const on = path === href;
          return (
            <li key={p.slug} className="shrink-0">
              <Link href={href} aria-current={on ? "page" : undefined} className={`flex min-h-[46px] items-center whitespace-nowrap text-[15px] font-medium ${on ? "text-british" : "text-obsidian"}`}>
                <span className={`jn-underline ${on ? "jn-underline-on" : ""}`}>{p.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

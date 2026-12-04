"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";

type Tab = { href: string; labelKey: string; icon: string };

const attendeeTabs: Tab[] = [
  { href: "/home", labelKey: "attendee.home", icon: "●" },
  { href: "/schedule", labelKey: "attendee.schedule", icon: "◴" },
  { href: "/feedback", labelKey: "attendee.feedback", icon: "✎" },
  { href: "/booths", labelKey: "attendee.booths", icon: "▢" }
];

export function BottomTabBar() {
  const { t } = useI18n();
  const pathname = usePathname();
  return (
    <nav className="sticky bottom-0 z-20 border-t border-stone bg-ivory">
      <ul className="mx-auto flex max-w-screen-sm">
        {attendeeTabs.map((tab) => {
          const active = pathname?.startsWith(tab.href);
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                className={`tap flex flex-col items-center justify-center gap-1 py-2 text-xs ${
                  active ? "text-forest" : "text-obsidian/60"
                }`}
              >
                <span aria-hidden className="text-lg leading-none">
                  {tab.icon}
                </span>
                <span>{t(tab.labelKey)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

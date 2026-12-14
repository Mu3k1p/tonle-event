import type { ReactNode } from "react";
import { JournalFooter } from "@/components/journal/JournalFooter";
import { JournalHeader } from "@/components/journal/JournalHeader";
import { getJournalLang } from "@/lib/journal/i18n";
import { getCategories, getSettings } from "@/lib/journal/public";

// Public pages: header, footer, centred column.
export default async function SiteLayout({ children }: { children: ReactNode }) {
  const lang = await getJournalLang();
  // The footer lists pillars; if the database is unreachable, the page still renders.
  const [categories, settings] = await Promise.all([getCategories().catch(() => []), getSettings().catch(() => null)]);
  return (
    <div className="flex min-h-dvh flex-col bg-[#F7F5EF]">
      <JournalHeader lang={lang} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
      <JournalFooter lang={lang} categories={categories} settings={settings} />
    </div>
  );
}

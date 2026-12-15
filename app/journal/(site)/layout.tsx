import type { ReactNode } from "react";
import { JournalFooter } from "@/components/journal/JournalFooter";
import { JournalHeader } from "@/components/journal/JournalHeader";
import { PillarNav } from "@/components/journal/PillarNav";
import { pillarName } from "@/components/journal/home/pillar";
import { getJournalLang, jt } from "@/lib/journal/i18n";
import { getCategories, getSettings } from "@/lib/journal/public";

// Public pages: one ivory sheet on a stone desk, with the masthead at the top.
export default async function SiteLayout({ children }: { children: ReactNode }) {
  const lang = await getJournalLang();
  // If the database is unreachable, the page still renders.
  const [categories, settings] = await Promise.all([getCategories().catch(() => []), getSettings().catch(() => null)]);
  return (
    <div className="jn-site min-h-dvh bg-stone xl:px-8 xl:py-10">
      <div className="mx-auto flex min-h-dvh max-w-[1400px] flex-col bg-ivory">
        <div className="flex-1 px-5 pb-4 pt-3 sm:px-10 sm:pt-5 lg:px-16">
          <JournalHeader lang={lang} brandHref={settings?.brand_site_url || "/"} />
          <PillarNav label={jt(lang, "footerCols.pillars")} items={categories.map((c) => ({ slug: c.slug, label: pillarName(lang, c) }))} />
          <main className="pt-8 lg:pt-14">{children}</main>
        </div>
        <JournalFooter lang={lang} categories={categories} settings={settings} />
      </div>
    </div>
  );
}

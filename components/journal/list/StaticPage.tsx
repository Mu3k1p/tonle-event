import { notFound } from "next/navigation";
import { PageHead } from "@/components/journal/list/PageHead";
import { getJournalLang, jt } from "@/lib/journal/i18n";
import { getPage } from "@/lib/journal/public";
import { renderBlocks } from "@/lib/journal/render";

// About and Privacy: editable text from journal.pages, rendered with the same safe renderer as articles.
export async function StaticPage({ slug }: { slug: string }) {
  const lang = await getJournalLang();
  const page = await getPage(slug);
  if (!page) notFound();
  const body = renderBlocks(page.body);
  return (
    <div className="flex flex-col gap-8">
      <PageHead eyebrow="TONLE JOURNAL" title={page.title} lead={page.intro} />
      {page.needsReview && (
        <p role="note" className="rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning">{jt(lang, "list.draftNotice")}</p>
      )}
      <div className="rounded-[1.25rem] bg-white p-6 shadow-e1 ring-1 ring-stone/60 sm:p-10">
        <div lang="en" className="journal-prose max-w-[68ch]" dangerouslySetInnerHTML={{ __html: body.html }} />
      </div>
    </div>
  );
}

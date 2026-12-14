import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PillarChips } from "@/components/journal/home/PillarChips";
import { PageHead } from "@/components/journal/list/PageHead";
import { Pager } from "@/components/journal/list/Pager";
import { StoryGrid } from "@/components/journal/list/StoryGrid";
import { localDigits } from "@/lib/journal/format";
import { getJournalLang, jt } from "@/lib/journal/i18n";
import { countPublic, getCategories, getLatest } from "@/lib/journal/public";

export const dynamic = "force-dynamic";
const PER_PAGE = 12;
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const cat = (await getCategories()).find((c) => c.slug === slug);
  return cat ? { title: cat.name, description: cat.description, alternates: { canonical: `/journal/category/${slug}` } } : { title: "Not found" };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const lang = await getJournalLang();
  const { slug } = await params;
  const categories = await getCategories();
  const cat = categories.find((c) => c.slug === slug);
  if (!cat) notFound();
  const count = await countPublic({ category: slug });
  const total = Math.max(1, Math.ceil(count / PER_PAGE));
  const page = Math.min(total, Math.max(1, Number((await searchParams).page) || 1));
  const cards = await getLatest({ category: slug, limit: PER_PAGE, offset: (page - 1) * PER_PAGE });
  const chips = categories.map((c) => ({ slug: c.slug, label: jt(lang, `pillars.${c.slug}`) }));
  return (
    <div className="flex flex-col gap-8">
      <PageHead eyebrow={localDigits(jt(lang, "list.stories", { n: count }), lang)} title={jt(lang, `pillars.${cat.slug}`)} lead={cat.description} />
      <CategoryChips items={chips} active={slug} />
      {cards.length ? <StoryGrid cards={cards} lang={lang} /> : <p className="text-obsidian/60">{jt(lang, "list.empty")}</p>}
      <Pager lang={lang} page={page} total={total} href={(n) => (n === 1 ? `/journal/category/${slug}` : `/journal/category/${slug}?page=${n}`)} />
    </div>
  );
}

function CategoryChips({ items, active }: { items: { slug: string; label: string }[]; active: string }) {
  // Same chips as the homepage, linking to pillar pages instead of filtering in place.
  return <PillarChips items={items} active={active} hrefFor={(s) => `/journal/category/${s}`} />;
}

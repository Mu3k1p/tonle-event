import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LeadStory } from "@/components/journal/home/LeadStory";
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
  // Page one opens with its newest story at full size.
  const [first, rest] = page === 1 ? [cards[0], cards.slice(1)] : [undefined, cards];
  return (
    <div className="flex flex-col gap-10 lg:gap-14">
      <PageHead note={localDigits(jt(lang, "list.stories", { n: count }), lang)} title={jt(lang, `pillars.${cat.slug}`)} lead={cat.description} />
      {!cards.length && <p className="text-obsidian/75">{jt(lang, "list.empty")}</p>}
      {first && <LeadStory card={first} lang={lang} />}
      {rest.length > 0 && <StoryGrid cards={rest} lang={lang} />}
      <Pager lang={lang} page={page} total={total} href={(n) => (n === 1 ? `/journal/category/${slug}` : `/journal/category/${slug}?page=${n}`)} />
    </div>
  );
}

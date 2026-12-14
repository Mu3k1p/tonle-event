import { StoryCard, type Flag } from "@/components/journal/home/StoryCard";
import { isNew, localDigits, timeAgo } from "@/lib/journal/format";
import { jt, type JournalLang } from "@/lib/journal/i18n";
import type { Card } from "@/lib/journal/public";

export function pillarLabel(lang: JournalLang, c: Card): string {
  const slug = c.category?.slug ?? "";
  const label = jt(lang, `pillars.${slug}`);
  return label === `pillars.${slug}` ? c.category?.name ?? "" : label;
}

export function StoryGrid({ cards, lang, columns = 3 }: { cards: Card[]; lang: JournalLang; columns?: 3 | 4 }) {
  const flag = (c: Card): Flag => (isNew(c.publishedAt) ? { kind: "new", label: jt(lang, "home.flagNew") } : null);
  return (
    <div className={`grid gap-4 sm:grid-cols-2 ${columns === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
      {cards.map((c) => (
        <StoryCard key={c.id} card={c} pillarLabel={pillarLabel(lang, c)} flag={flag(c)}
          meta={`${timeAgo(c.publishedAt, lang)} · ${localDigits(jt(lang, "home.minRead", { n: c.readingMinutes }), lang)}`} />
      ))}
    </div>
  );
}

import { StoryCard } from "@/components/journal/home/StoryCard";
import type { JournalLang } from "@/lib/journal/i18n";
import type { Card } from "@/lib/journal/public";

export function StoryGrid({ cards, lang }: { cards: Card[]; lang: JournalLang }) {
  return (
    <div className="grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-y-12">
      {cards.map((c, i) => <StoryCard key={c.id} card={c} lang={lang} index={i} />)}
    </div>
  );
}

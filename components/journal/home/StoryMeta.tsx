import { formatDate } from "@/lib/journal/format";
import type { JournalLang } from "@/lib/journal/i18n";
import type { Card } from "@/lib/journal/public";
import { pillarName } from "./pillar";

/** Date on the left, pillar on the right: the line under every photo. */
export function StoryMeta({ card, lang, spread = true }: { card: Card; lang: JournalLang; spread?: boolean }) {
  return (
    <p className={`flex items-baseline gap-x-5 text-[13px] text-obsidian/75 ${spread ? "justify-between" : ""}`}>
      <time dateTime={card.publishedAt} className="shrink-0">{formatDate(card.publishedAt, lang)}</time>
      <span className="truncate text-[#7A5226]">{pillarName(lang, card.category)}</span>
    </p>
  );
}

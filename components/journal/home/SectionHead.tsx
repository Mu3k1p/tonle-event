import type { JournalLang } from "@/lib/journal/i18n";
import { titleFont } from "./pillar";

/** A section title sitting on a rule, with an optional note on the right. */
export function SectionHead({ id, title, note, lang }: { id?: string; title: string; note?: string; lang: JournalLang }) {
  return (
    <div className="mb-6 flex items-baseline justify-between gap-6 border-t-2 border-obsidian pt-3">
      <h2 id={id} className={`${titleFont(lang)} text-2xl text-obsidian`}>{title}</h2>
      {note && <p className="text-right text-[13px] text-obsidian/75">{note}</p>}
    </div>
  );
}

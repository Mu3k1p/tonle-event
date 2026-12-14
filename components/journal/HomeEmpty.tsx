import { jt, type JournalLang } from "@/lib/journal/i18n";

// Never a blank state: the homepage says what will appear before anything is published.
export function HomeEmpty({ lang }: { lang: JournalLang }) {
  return (
    <section className="rounded-card border border-stone bg-ivory p-6 shadow-e1">
      <p className={`text-3xl leading-tight text-forest ${lang === "en" ? "font-accent italic" : "font-semibold"}`}>{jt(lang, "home.emptyTitle")}</p>
      <p className="mt-3 text-base text-obsidian/70">{jt(lang, "home.emptyBody")}</p>
    </section>
  );
}

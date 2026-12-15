import { jt, type JournalLang } from "@/lib/journal/i18n";

// Never a blank state: the front page says what will appear before anything is published.
export function HomeEmpty({ lang }: { lang: JournalLang }) {
  return (
    <section className="max-w-3xl py-10">
      <h1 className={`text-british ${lang === "en" ? "font-accent text-6xl italic leading-none" : "font-khmer text-4xl leading-[1.6]"}`}>{jt(lang, "home.emptyTitle")}</h1>
      <p className="mt-5 max-w-[54ch] text-[17px] leading-relaxed text-obsidian/85">{jt(lang, "home.emptyBody")}</p>
    </section>
  );
}

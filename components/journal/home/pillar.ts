import { jt, type JournalLang } from "@/lib/journal/i18n";

/**
 * Headline style per language. Siemreap has one weight and tall marks, so Khmer
 * stays regular with open leading; Manrope is set tight and semibold.
 */
export function titleFont(language: "km" | "en"): string {
  return language === "km" ? "font-khmer font-normal !leading-[1.55]" : "font-latin font-semibold tracking-[-0.025em]";
}

/** A pillar's name in the reader's language, falling back to the stored name. */
export function pillarName(lang: JournalLang, category: { name: string; slug: string } | null): string {
  if (!category) return "";
  const key = `pillars.${category.slug}`;
  const label = jt(lang, key);
  return label === key ? category.name : label;
}

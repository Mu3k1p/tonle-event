// Journal strings. Khmer first, English second, like the rest of the site.
// Server components call jt(lang, "home.emptyTitle"); getJournalLang() reads the
// same tonle_lang cookie the main site's I18nProvider writes.
import km from "./km.json";
import en from "./en.json";

export type JournalLang = "km" | "en";
type Dict = typeof km;

const dicts: Record<JournalLang, Dict> = { km, en };

export function jt(lang: JournalLang, path: string, vars?: Record<string, string | number>): string {
  const pick = (dict: unknown) =>
    path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], dict);
  const value = pick(dicts[lang]) ?? pick(dicts.km) ?? path;
  let text = String(value);
  for (const [k, v] of Object.entries(vars ?? {})) text = text.replaceAll(`{${k}}`, String(v));
  return text;
}

export async function getJournalLang(): Promise<JournalLang> {
  const { cookies } = await import("next/headers");
  const store = await cookies();
  return store.get("tonle_lang")?.value === "en" ? "en" : "km";
}

/** A list of strings, such as the three disciplines. */
export function jlist(lang: JournalLang, path: string): string[] {
  const pick = (dict: unknown) =>
    path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], dict);
  const value = pick(dicts[lang]) ?? pick(dicts.km);
  return Array.isArray(value) ? value.map(String) : [];
}

// Small display helpers shared by public pages. Khmer gets Khmer digits.
import type { JournalLang } from "@/lib/journal/i18n";

const KM_DIGITS = "០១២៣៤៥៦៧៨៩";
export function localDigits(text: string, lang: JournalLang): string {
  return lang === "km" ? text.replace(/[0-9]/g, (d) => KM_DIGITS[Number(d)]) : text;
}

export function timeAgo(iso: string, lang: JournalLang, now = new Date()): string {
  const seconds = Math.max(0, (now.getTime() - new Date(iso).getTime()) / 1000);
  const words = lang === "km"
    ? { now: "អម្បាញ់មិញ", m: " នាទីមុន", h: " ម៉ោងមុន", d: " ថ្ងៃមុន" }
    : { now: "just now", m: "m ago", h: "h ago", d: "d ago" };
  let text: string;
  if (seconds < 60) return words.now;
  if (seconds < 3600) text = `${Math.floor(seconds / 60)}${words.m}`;
  else if (seconds < 86_400) text = `${Math.floor(seconds / 3600)}${words.h}`;
  else if (seconds < 7 * 86_400) text = `${Math.floor(seconds / 86_400)}${words.d}`;
  else return formatDate(iso, lang);
  return localDigits(text, lang);
}

export function formatDate(iso: string, lang: JournalLang): string {
  return localDigits(new Intl.DateTimeFormat(lang === "km" ? "km-KH" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Phnom_Penh" })
    .format(new Date(iso)), lang);
}

/** Today's date for the masthead, with the weekday, in Phnom Penh time. */
export function formatLongDate(date: Date, lang: JournalLang): string {
  return localDigits(new Intl.DateTimeFormat(lang === "km" ? "km-KH" : "en-GB", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Phnom_Penh"
  }).format(date), lang);
}

export function compactNumber(n: number, lang: JournalLang): string {
  const text = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);
  return localDigits(text, lang);
}

export function isNew(iso: string, now = new Date()): boolean {
  return now.getTime() - new Date(iso).getTime() < 48 * 3600_000;
}

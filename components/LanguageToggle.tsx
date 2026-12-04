"use client";

import { useI18n } from "@/lib/i18n/provider";

export function LanguageToggle() {
  const { lang, setLang } = useI18n();
  const next = lang === "km" ? "en" : "km";
  const label = next === "km" ? "ខ្មែរ" : "EN";
  return (
    <button
      type="button"
      onClick={() => setLang(next)}
      className="tap rounded-pill border border-stone bg-ivory px-3 text-sm text-obsidian"
      aria-label="Change language"
    >
      {label}
    </button>
  );
}

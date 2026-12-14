"use client";

import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";

// Same control as the main site's LanguageToggle, plus a refresh so the
// server-rendered Journal pages re-render in the newly chosen language.
export function JournalLanguageToggle({ className = "border-ivory/30 text-ivory" }: { className?: string }) {
  const { lang, setLang } = useI18n();
  const router = useRouter();
  const next = lang === "km" ? "en" : "km";
  return (
    <button
      type="button"
      onClick={() => {
        setLang(next);
        router.refresh();
      }}
      className={`tap rounded-pill border px-3 text-sm ${className}`}
      aria-label="Change language"
    >
      {next === "km" ? "ខ្មែរ" : "EN"}
    </button>
  );
}

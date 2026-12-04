"use client";

import { useI18n } from "@/lib/i18n/provider";

export function Footer() {
  const { t } = useI18n();
  return (
    <footer className="py-6 text-center text-xs text-obsidian/60">
      {t("common.poweredBy")}
    </footer>
  );
}

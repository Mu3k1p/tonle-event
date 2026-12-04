"use client";

import { useI18n } from "@/lib/i18n/provider";

export type SyncState = "saved" | "uploading" | "synced";

export function SyncChip({ state }: { state: SyncState }) {
  const { t } = useI18n();
  const label =
    state === "saved"
      ? t("sync.savedOnPhone")
      : state === "uploading"
        ? t("sync.uploading")
        : t("sync.allSynced");
  const dot =
    state === "saved"
      ? "bg-bronze"
      : state === "uploading"
        ? "bg-british animate-pulse"
        : "bg-forest";

  return (
    <span className="inline-flex items-center gap-2 rounded-pill bg-stone/60 px-3 py-1 text-xs text-obsidian">
      <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden />
      {label}
    </span>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/journal/dash-i18n";
import { api, Btn, PageTitle } from "./ui";

type Row = { id: string; verb: string; target_type: string; target_label: string; actor: string | null; created_at: string; metadata: Record<string, unknown> };

export function Activity() {
  const t = useT();
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => { void api<{ items: Row[] }>("/api/journal/activity", { page }).then((r) => r.ok && setRows(r.data.items)); }, [page]);
  const when = new Intl.DateTimeFormat(t.lang === "km" ? "km-KH" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Phnom_Penh" });
  return (
    <div>
      <PageTitle title={t({ km: "សកម្មភាព", en: "Activity" })} lead={t({ km: "អ្វីដែលបានកើតឡើង ដោយអ្នកណា និងពេលណា។", en: "What happened, by whom, and when." })} />
      <div className="overflow-hidden rounded-2xl bg-white shadow-e1 ring-1 ring-stone/60">
        <ul className="divide-y divide-stone/60 text-sm">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3">
              <span className="font-semibold text-obsidian">{r.actor ?? t({ km: "ប្រព័ន្ធ", en: "System" })}</span>
              <code className="rounded bg-ivory px-1.5 text-xs text-forest">{r.verb}</code>
              <span className="min-w-0 flex-1 truncate text-obsidian/70">{r.target_label}</span>
              <span className="text-xs text-obsidian/40">{when.format(new Date(r.created_at))}</span>
            </li>
          ))}
        </ul>
        {!rows.length && <p className="p-8 text-center text-sm text-obsidian/50">—</p>}
      </div>
      <div className="mt-4 flex justify-center gap-3">
        <Btn disabled={page <= 1} onClick={() => setPage(page - 1)}>←</Btn>
        <Btn disabled={rows.length < 50} onClick={() => setPage(page + 1)}>→</Btn>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { STATUS_LABEL, useT } from "@/lib/journal/dash-i18n";
import { timeAgo } from "@/lib/journal/format";
import type { JournalRole } from "@/lib/journal/workflow";
import { PageTitle, Panel, StatusBadge } from "./ui";

type Recent = { id: string; title: string; status: string; updatedAt: string; thumb: string | null; category: { name: string } | null };

export function Overview({ role, counts, recent, published, reads30d, top }: {
  role: JournalRole; counts: Record<string, number>; recent: Recent[]; published: number; reads30d: number;
  top: { id: string; title: string; views: number }[];
}) {
  const t = useT();
  const tiles: { key: string; tone: string }[] = [
    { key: "draft", tone: "text-obsidian" }, { key: "in_review", tone: "text-warning" },
    { key: "scheduled", tone: "text-info" }, { key: "published", tone: "text-success" }
  ];
  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={t({ km: "ទិដ្ឋភាពទូទៅ", en: "Overview" })} lead={t({ km: "ស្ថានភាពទស្សនាវដ្តីនៅថ្ងៃនេះ", en: "Where the Journal stands today" })} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {role === "analyst" ? (
          <>
            <Stat label={t({ km: "អត្ថបទបានផ្សាយ", en: "Stories published" })} value={published} tone="text-success" />
            <Stat label={t({ km: "ការអាន ៣០ ថ្ងៃ", en: "Reads, last 30 days" })} value={reads30d} tone="text-forest" />
          </>
        ) : tiles.map((x) => (
          <Link key={x.key} href={`/journal/dashboard/articles?status=${x.key}`} className="rounded-2xl bg-white p-5 shadow-e1 ring-1 ring-stone/60 transition hover:ring-forest/30">
            <p className={`text-3xl font-extrabold ${x.tone}`}>{counts[x.key] ?? 0}</p>
            <p className="mt-1 text-xs font-semibold text-obsidian/60">{t(STATUS_LABEL[x.key])}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        {role !== "analyst" && (
          <Panel title={t({ km: "កែសម្រួលថ្មីៗ", en: "Recently edited" })}
            actions={<Link href="/journal/dashboard/articles" className="text-xs font-semibold text-forest hover:underline">{t({ km: "មើលទាំងអស់", en: "See all" })}</Link>}>
            {recent.length ? (
              <ul className="divide-y divide-stone/60">
                {recent.map((a) => (
                  <li key={a.id}>
                    <Link href={`/journal/dashboard/articles/${a.id}`} className="flex items-center gap-3 py-3 hover:text-forest">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {a.thumb ? <img src={a.thumb} alt="" className="h-11 w-16 shrink-0 rounded-lg object-cover" /> : <span className="h-11 w-16 shrink-0 rounded-lg bg-stone/60" />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-obsidian">{a.title}</span>
                        <span className="text-xs text-obsidian/50">{a.category?.name} · {timeAgo(a.updatedAt, t.lang)}</span>
                      </span>
                      <StatusBadge status={a.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-obsidian/60">{t({ km: "មិនទាន់មានអត្ថបទទេ។", en: "No articles yet." })}</p>}
          </Panel>
        )}
        <div className="flex flex-col gap-6">
          {role !== "analyst" && (
            <div className="grid grid-cols-2 gap-4">
              <Stat label={t({ km: "ការអាន ៣០ ថ្ងៃ", en: "Reads, 30 days" })} value={reads30d} tone="text-forest" />
              <Stat label={t(STATUS_LABEL.archived)} value={counts.archived ?? 0} tone="text-obsidian/70" />
            </div>
          )}
          <Panel title={t({ km: "អានច្រើនបំផុត ៣០ ថ្ងៃ", en: "Most read, 30 days" })}>
            {top.length ? (
              <ol className="flex flex-col gap-3">
                {top.map((a, i) => (
                  <li key={a.id} className="flex items-center gap-3 text-sm">
                    <span className="w-5 text-lg font-extrabold text-stone">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate font-semibold text-obsidian">{a.title}</span>
                    <span className="text-xs text-obsidian/50">{a.views}</span>
                  </li>
                ))}
              </ol>
            ) : <p className="text-sm text-obsidian/60">{t({ km: "មិនទាន់មានការអានទេ។", en: "No reads yet." })}</p>}
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-e1 ring-1 ring-stone/60">
      <p className={`text-3xl font-extrabold ${tone}`}>{new Intl.NumberFormat("en", { notation: "compact" }).format(value)}</p>
      <p className="mt-1 text-xs font-semibold text-obsidian/60">{label}</p>
    </div>
  );
}

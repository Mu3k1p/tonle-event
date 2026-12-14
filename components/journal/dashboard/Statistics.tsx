"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/journal/dash-i18n";
import { PageTitle, Panel } from "./ui";

type Report = {
  days: number;
  totals: { reads: number; readers: number; prev_reads: number };
  daily: { day: string; reads: number; readers: number }[];
  top_articles: { id: string; title: string; slug: string; reads: number }[];
  referrers: { domain: string; reads: number }[];
  devices: { device: string; reads: number }[];
  pillars: { name: string; reads: number }[];
  subscribers: { active: number; pending: number; joined: number; left: number };
  campaigns: { id: string; subject: string; sent_at: string; sent: number; clicked: number }[];
};

const fmt = (n: number) => new Intl.NumberFormat("en").format(n);

export function Statistics() {
  const t = useT();
  const [days, setDays] = useState(30);
  const [r, setR] = useState<Report | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);

  useEffect(() => {
    setR(null);
    void fetch("/api/journal/analytics", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ days }) })
      .then((res) => res.json()).then((d) => setR(d.report ?? null));
  }, [days]);

  const change = r && r.totals.prev_reads ? Math.round(((r.totals.reads - r.totals.prev_reads) / r.totals.prev_reads) * 100) : null;
  const max = r ? Math.max(1, ...r.daily.map((d) => d.reads)) : 1;
  const dayLabel = (iso: string) => new Intl.DateTimeFormat(t.lang === "km" ? "km-KH" : "en-GB", { day: "numeric", month: "short" }).format(new Date(`${iso}T00:00:00`));
  const device: Record<string, { km: string; en: string }> = { mobile: { km: "ទូរស័ព្ទ", en: "Phone" }, tablet: { km: "ថេប្លេត", en: "Tablet" }, desktop: { km: "កុំព្យូទ័រ", en: "Computer" } };

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={t({ km: "ស្ថិតិ", en: "Statistics" })}
        lead={t({ km: "ការអានពិតប្រាកដ។ មិនរាប់ bot និងបុគ្គលិក។ មិនរក្សាទុកអាសយដ្ឋាន IP។", en: "Real reads. Bots and staff are not counted. No IP addresses are stored." })}
        actions={
          <div role="group" aria-label={t({ km: "រយៈពេល", en: "Period" })} className="flex rounded-pill border border-stone bg-white p-1">
            {[7, 30, 90, 365].map((d) => (
              <button key={d} type="button" onClick={() => setDays(d)} aria-pressed={days === d}
                className={`rounded-pill px-3 py-1.5 text-xs font-bold ${days === d ? "bg-forest text-ivory" : "text-obsidian/60 hover:text-forest"}`}>
                {d === 365 ? t({ km: "១ ឆ្នាំ", en: "1 year" }) : t({ km: "{d} ថ្ងៃ", en: "{d} days" }, { d })}
              </button>
            ))}
          </div>
        } />

      {!r ? <p className="text-sm text-obsidian/50">…</p> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Tile label={t({ km: "ការអាន", en: "Reads" })} value={fmt(r.totals.reads)}
              note={change === null ? undefined : `${change >= 0 ? "▲" : "▼"} ${Math.abs(change)}% ${t({ km: "ធៀបរយៈពេលមុន", en: "vs previous period" })}`} />
            <Tile label={t({ km: "អ្នកអានប្លែកៗ (ប្រចាំថ្ងៃ)", en: "Unique readers (daily)" })} value={fmt(r.totals.readers)} />
            <Tile label={t({ km: "អ្នកជាវសកម្ម", en: "Active subscribers" })} value={fmt(r.subscribers.active)}
              note={`+${r.subscribers.joined} / −${r.subscribers.left}`} />
            <Tile label={t({ km: "រង់ចាំការបញ្ជាក់", en: "Waiting to confirm" })} value={fmt(r.subscribers.pending)} />
          </div>

          <Panel title={t({ km: "ការអានប្រចាំថ្ងៃ", en: "Reads per day" })}
            actions={<button type="button" className="text-xs font-semibold text-forest hover:underline" onClick={() => setTable(!table)}>
              {table ? t({ km: "បង្ហាញក្រាហ្វ", en: "Show chart" }) : t({ km: "បង្ហាញតារាង", en: "Show table" })}</button>}>
            {table ? (
              <div className="max-h-80 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-obsidian/50"><tr><th className="py-1">{t({ km: "ថ្ងៃ", en: "Day" })}</th><th className="py-1 text-right">{t({ km: "ការអាន", en: "Reads" })}</th><th className="py-1 text-right">{t({ km: "អ្នកអាន", en: "Readers" })}</th></tr></thead>
                  <tbody>{[...r.daily].reverse().map((d) => <tr key={d.day} className="border-t border-stone/50"><td className="py-1">{dayLabel(d.day)}</td><td className="py-1 text-right">{d.reads}</td><td className="py-1 text-right">{d.readers}</td></tr>)}</tbody>
                </table>
              </div>
            ) : (
              <div className="relative">
                <div className="flex h-48 items-end gap-[2px]" onMouseLeave={() => setHover(null)}>
                  {r.daily.map((d, i) => (
                    <div key={d.day} className="group flex h-full flex-1 cursor-default items-end" onMouseEnter={() => setHover(i)}
                      aria-label={`${dayLabel(d.day)}: ${d.reads}`} role="img">
                      <div className={`w-full rounded-t-[4px] transition-colors ${hover === i ? "bg-bronze" : "bg-forest"}`}
                        style={{ height: `${Math.max(d.reads ? 2 : 0, (d.reads / max) * 100)}%` }} />
                    </div>
                  ))}
                </div>
                <div className="mt-1 flex justify-between border-t border-stone pt-1 text-[10px] text-obsidian/40">
                  <span>{dayLabel(r.daily[0].day)}</span><span>{dayLabel(r.daily[r.daily.length - 1].day)}</span>
                </div>
                {hover !== null && (
                  <div className="pointer-events-none absolute -top-2 rounded-lg bg-obsidian px-2.5 py-1.5 text-xs text-ivory shadow-e3"
                    style={{ left: `clamp(0px, calc(${((hover + 0.5) / r.daily.length) * 100}% - 60px), calc(100% - 120px))` }}>
                    <p className="font-bold">{dayLabel(r.daily[hover].day)}</p>
                    <p>{t({ km: "ការអាន {n}", en: "{n} reads" }, { n: r.daily[hover].reads })} · {t({ km: "អ្នកអាន {n}", en: "{n} readers" }, { n: r.daily[hover].readers })}</p>
                  </div>
                )}
              </div>
            )}
          </Panel>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title={t({ km: "អត្ថបទអានច្រើនបំផុត", en: "Most-read stories" })}>
              <Bars rows={r.top_articles.map((a) => ({ label: a.title, value: a.reads, href: `/journal/article/${a.slug}` }))} empty={t({ km: "មិនទាន់មានការអានទេ។", en: "No reads yet." })} />
            </Panel>
            <Panel title={t({ km: "អ្នកអានមកពីណា", en: "Where readers come from" })}>
              <Bars rows={r.referrers.map((x) => ({ label: x.domain === "direct" ? t({ km: "ផ្ទាល់ ឬមិនស្គាល់", en: "Direct or unknown" }) : x.domain, value: x.reads }))} empty="—" />
            </Panel>
            <Panel title={t({ km: "ប្រធានបទ", en: "Pillars" })}>
              <Bars rows={r.pillars.map((x) => ({ label: x.name, value: x.reads }))} empty="—" />
            </Panel>
            <Panel title={t({ km: "ឧបករណ៍", en: "Devices" })}>
              <Bars rows={r.devices.map((x) => ({ label: device[x.device] ? t(device[x.device]) : x.device, value: x.reads }))} empty="—" />
            </Panel>
          </div>

          <Panel title={t({ km: "ព្រឹត្តិប័ត្រដែលបានផ្ញើ", en: "Newsletters sent" })}>
            {r.campaigns.length ? (
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-obsidian/50"><tr><th className="py-1">{t({ km: "ប្រធានបទ", en: "Subject" })}</th><th className="py-1 text-right">{t({ km: "បានផ្ញើ", en: "Sent" })}</th><th className="py-1 text-right">{t({ km: "បានចុច", en: "Clicked" })}</th></tr></thead>
                <tbody>{r.campaigns.map((c) => (
                  <tr key={c.id} className="border-t border-stone/50"><td className="py-2">{c.subject}</td><td className="py-2 text-right">{c.sent}</td>
                    <td className="py-2 text-right">{c.clicked} {c.sent ? <span className="text-obsidian/50">({Math.round((c.clicked / c.sent) * 100)}%)</span> : null}</td></tr>
                ))}</tbody>
              </table>
            ) : <p className="text-sm text-obsidian/50">{t({ km: "មិនទាន់បានផ្ញើទេ។", en: "None sent yet." })}</p>}
          </Panel>
        </>
      )}
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-e1 ring-1 ring-stone/60">
      <p className="text-3xl font-extrabold text-obsidian">{value}</p>
      <p className="mt-1 text-xs font-semibold text-obsidian/60">{label}</p>
      {note && <p className="mt-1 text-[11px] text-obsidian/50">{note}</p>}
    </div>
  );
}

function Bars({ rows, empty }: { rows: { label: string; value: number; href?: string }[]; empty: string }) {
  if (!rows.length) return <p className="text-sm text-obsidian/50">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${r.value}`}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            {r.href ? <a href={r.href} target="_blank" rel="noreferrer" className="truncate text-obsidian hover:text-forest">{r.label}</a> : <span className="truncate text-obsidian">{r.label}</span>}
            <span className="shrink-0 text-xs font-semibold text-obsidian/60">{fmt(r.value)}</span>
          </div>
          <div className="h-2 rounded-full bg-stone/40">
            <div className="h-2 rounded-full bg-forest" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

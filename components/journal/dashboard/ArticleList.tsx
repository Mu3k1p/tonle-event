"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ACTION_LABEL, STATUS_LABEL, useT } from "@/lib/journal/dash-i18n";
import { timeAgo } from "@/lib/journal/format";
import type { JournalRole } from "@/lib/journal/workflow";
import { api, Btn, Input, Notice, PageTitle, Select, StatusBadge } from "./ui";

type Row = {
  id: string; title: string; slug: string; status: string; updatedAt: string; publishedAt: string | null; viewCount: number;
  isFeatured: boolean; isSelected: boolean; thumb: string | null; category: { name: string } | null; author: { name: string } | null;
};
type ListData = { items: Row[]; total: number; page: number; pageSize: number; counts: Record<string, number> };

const TABS = ["", "draft", "in_review", "scheduled", "published", "archived", "trash"] as const;
const BULK: Record<string, string[]> = {
  "": ["trash"], draft: ["publish", "trash"], in_review: ["approve_publish", "return_to_draft", "trash"],
  scheduled: ["unschedule", "trash"], published: ["unpublish", "archive", "trash"], archived: ["restore", "trash"],
  trash: ["restore", "delete_permanently"]
};

export function ArticleList({ role, categories }: { role: JournalRole; categories: { id: string; name: string }[] }) {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const status = params.get("status") ?? "";
  const [q, setQ] = useState(params.get("q") ?? "");
  const [category, setCategory] = useState(params.get("category") ?? "");
  const [sort, setSort] = useState(params.get("sort") ?? "-updated_at");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ListData | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<{ kind: "success" | "error" | "warning"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await api<ListData>("/api/journal/articles/list", {
      status: status || undefined, q: q || undefined, category: category || undefined, sort, page
    });
    if (res.ok) setData(res.data);
    setPicked(new Set());
  }, [status, q, category, sort, page]);

  useEffect(() => { const h = setTimeout(load, q ? 250 : 0); return () => clearTimeout(h); }, [load, q]);

  const setStatus = (s: string) => { setPage(1); router.replace(s ? `/journal/dashboard/articles?status=${s}` : "/journal/dashboard/articles"); };
  const editor = role === "admin" || role === "editor";
  const actions = (BULK[status] ?? []).filter((a) => editor || a === "trash").filter((a) => a !== "delete_permanently" || role === "admin");

  async function bulk(action: string) {
    if (action === "delete_permanently" && !window.confirm(t({ km: "លុបអត្ថបទទាំងនេះជាអចិន្ត្រៃយ៍? មិនអាចយកមកវិញបានទេ។", en: "Delete these articles forever? This cannot be undone." }))) return;
    setBusy(true);
    const res = await api<{ done: number; refused: number }>("/api/journal/articles/bulk", { action, ids: [...picked], confirmPermanent: action === "delete_permanently" });
    setBusy(false);
    if (res.ok) {
      setMessage(res.data.refused
        ? { kind: "warning", text: t({ km: "បានធ្វើ {d}។ មិនអាចធ្វើ {r} (ខ្វះព័ត៌មាន ឬគ្មានសិទ្ធិ)។", en: "Done for {d}. {r} could not be changed (missing details or no permission)." }, { d: res.data.done, r: res.data.refused }) }
        : { kind: "success", text: t({ km: "បានធ្វើរួចសម្រាប់ {d}។", en: "Done for {d}." }, { d: res.data.done }) });
      void load();
    } else setMessage({ kind: "error", text: t({ km: "មិនបានសម្រេច។", en: "That did not work." }) });
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const allPicked = Boolean(data?.items.length) && data!.items.every((r) => picked.has(r.id));

  return (
    <div>
      <PageTitle title={t({ km: "អត្ថបទ", en: "Articles" })}
        lead={role === "author" ? t({ km: "អត្ថបទរបស់អ្នក", en: "Your articles" }) : undefined}
        actions={<Link href="/journal/dashboard/articles/new" className="inline-flex min-h-[38px] items-center rounded-pill bg-forest px-4 text-sm font-semibold text-ivory hover:bg-british">+ {t({ km: "អត្ថបទថ្មី", en: "New article" })}</Link>} />

      <div className="mb-4 flex gap-1 overflow-x-auto border-b border-stone [scrollbar-width:none]">
        {TABS.map((s) => (
          <button key={s || "all"} type="button" onClick={() => setStatus(s)}
            className={`shrink-0 border-b-2 px-3 pb-2.5 pt-1 text-sm font-semibold transition ${status === s ? "border-forest text-forest" : "border-transparent text-obsidian/50 hover:text-obsidian"}`}>
            {s ? t(STATUS_LABEL[s]) : t({ km: "ទាំងអស់", en: "All" })}
            {s && data?.counts?.[s] ? <span className="ml-1.5 rounded-pill bg-stone/60 px-1.5 text-[10px] text-obsidian/70">{data.counts[s]}</span> : null}
          </button>
        ))}
      </div>

      <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_200px_180px]">
        <Input type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder={t({ km: "ស្វែងរកតាមចំណងជើង", en: "Search titles" })} aria-label={t({ km: "ស្វែងរក", en: "Search" })} />
        <Select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} aria-label={t({ km: "ប្រធានបទ", en: "Pillar" })}>
          <option value="">{t({ km: "ប្រធានបទទាំងអស់", en: "All pillars" })}</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value)} aria-label={t({ km: "តម្រៀប", en: "Sort" })}>
          <option value="-updated_at">{t({ km: "កែចុងក្រោយ", en: "Last edited" })}</option>
          <option value="-published_at">{t({ km: "ផ្សាយចុងក្រោយ", en: "Last published" })}</option>
          <option value="title">{t({ km: "ចំណងជើង ក-អ", en: "Title A-Z" })}</option>
          <option value="-view_count">{t({ km: "អានច្រើនបំផុត", en: "Most read" })}</option>
        </Select>
      </div>

      {message && <div className="mb-4"><Notice kind={message.kind}>{message.text}</Notice></div>}

      {picked.size > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm text-ivory">
          <span className="font-semibold">{t({ km: "បានជ្រើស {n}", en: "{n} selected" }, { n: picked.size })}</span>
          {actions.map((a) => (
            <button key={a} type="button" disabled={busy} onClick={() => bulk(a)}
              className={`rounded-pill px-3 py-1 text-xs font-bold ${a === "delete_permanently" || a === "trash" ? "bg-danger text-white" : "bg-ivory text-forest"}`}>{t(ACTION_LABEL[a])}</button>
          ))}
          <button type="button" className="ml-auto text-xs text-ivory/70 hover:text-ivory" onClick={() => setPicked(new Set())}>{t({ km: "បោះបង់", en: "Clear" })}</button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl bg-white shadow-e1 ring-1 ring-stone/60">
        <table className="w-full text-sm">
          <thead className="border-b border-stone/70 bg-ivory/60 text-left text-[11px] font-bold uppercase tracking-wider text-obsidian/50">
            <tr>
              <th className="w-10 px-4 py-3">
                <input type="checkbox" aria-label={t({ km: "ជ្រើសទាំងអស់", en: "Select all" })} checked={allPicked}
                  onChange={() => setPicked(allPicked ? new Set() : new Set(data?.items.map((r) => r.id)))} />
              </th>
              <th className="px-2 py-3">{t({ km: "អត្ថបទ", en: "Article" })}</th>
              <th className="hidden px-2 py-3 md:table-cell">{t({ km: "ស្ថានភាព", en: "Status" })}</th>
              <th className="hidden px-2 py-3 lg:table-cell">{t({ km: "អ្នកនិពន្ធ", en: "Author" })}</th>
              <th className="hidden px-2 py-3 text-right sm:table-cell">{t({ km: "ការអាន", en: "Reads" })}</th>
              <th className="hidden px-4 py-3 text-right sm:table-cell">{t({ km: "កែ", en: "Edited" })}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone/60">
            {data?.items.map((r) => (
              <tr key={r.id} className={`transition hover:bg-ivory/50 ${picked.has(r.id) ? "bg-ivory/70" : ""}`}>
                <td className="px-4 py-3 align-middle">
                  <input type="checkbox" aria-label={r.title} checked={picked.has(r.id)}
                    onChange={() => { const n = new Set(picked); n.has(r.id) ? n.delete(r.id) : n.add(r.id); setPicked(n); }} />
                </td>
                <td className="px-2 py-3">
                  <Link href={`/journal/dashboard/articles/${r.id}`} className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {r.thumb ? <img src={r.thumb} alt="" className="h-10 w-14 shrink-0 rounded-lg object-cover" /> : <span className="h-10 w-14 shrink-0 rounded-lg bg-stone/60" />}
                    <span className="min-w-0">
                      <span className="line-clamp-1 font-semibold text-obsidian hover:text-forest">{r.title}</span>
                      <span className="flex flex-wrap items-center gap-x-2 text-xs text-obsidian/50">
                        {r.category?.name}
                        {r.isFeatured && <span className="font-bold text-bronze">★ {t({ km: "ពិសេស", en: "Featured" })}</span>}
                        {r.isSelected && !r.isFeatured && <span className="font-bold text-bronze">{t({ km: "ជ្រើសរើស", en: "Selected" })}</span>}
                        <span className="md:hidden"><StatusBadge status={r.status} /></span>
                      </span>
                    </span>
                  </Link>
                </td>
                <td className="hidden px-2 py-3 md:table-cell"><StatusBadge status={r.status} /></td>
                <td className="hidden px-2 py-3 text-obsidian/70 lg:table-cell">{r.author?.name}</td>
                <td className="hidden px-2 py-3 text-right text-obsidian/70 sm:table-cell">{r.viewCount}</td>
                <td className="hidden whitespace-nowrap px-4 py-3 text-right text-xs text-obsidian/50 sm:table-cell">{timeAgo(r.updatedAt, t.lang)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && !data.items.length && <p className="p-8 text-center text-sm text-obsidian/50">{t({ km: "រកមិនឃើញអត្ថបទទេ។", en: "No articles found." })}</p>}
        {!data && <p className="p-8 text-center text-sm text-obsidian/50">…</p>}
      </div>

      {pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <Btn disabled={page <= 1} onClick={() => setPage(page - 1)}>←</Btn>
          <span className="text-obsidian/60">{page} / {pages}</span>
          <Btn disabled={page >= pages} onClick={() => setPage(page + 1)}>→</Btn>
        </div>
      )}
    </div>
  );
}

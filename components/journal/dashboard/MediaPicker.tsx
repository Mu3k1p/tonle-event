"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "@/lib/journal/dash-i18n";
import { api, Btn, Input } from "./ui";
import { ACCEPT, UPLOAD_ERRORS, uploadImage, type MediaItem } from "./upload";

/** Grid of library images with search and drag-and-drop upload. */
export function MediaGrid({ onPick, selectedId, refreshKey = 0 }: { onPick: (m: MediaItem) => void; selectedId?: string | null; refreshKey?: number }) {
  const t = useT();
  const [items, setItems] = useState<MediaItem[]>([]);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [uploading, setUploading] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const res = await api<{ items: MediaItem[]; total: number }>("/api/journal/media/list", { q: q || undefined, page });
    if (res.ok) { setItems(res.data.items); setTotal(res.data.total); }
  }, [q, page]);
  useEffect(() => { const h = setTimeout(load, q ? 250 : 0); return () => clearTimeout(h); }, [load, q, refreshKey]);

  async function upload(files: FileList | File[]) {
    const list = [...files].slice(0, 20);
    setErrors([]);
    setUploading(list.length);
    const problems: string[] = [];
    for (const f of list) {
      const res = await uploadImage(f);
      if (!res.ok) problems.push(`${f.name}: ${t(UPLOAD_ERRORS[res.error] ?? UPLOAD_ERRORS.upload_failed)}`);
      setUploading((n) => n - 1);
    }
    setErrors(problems);
    setPage(1);
    await load();
  }

  return (
    <div className="flex flex-col gap-4"
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); if (e.dataTransfer.files.length) void upload(e.dataTransfer.files); }}>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input type="search" placeholder={t({ km: "ស្វែងរករូបភាព", en: "Search images" })} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <Btn kind="primary" onClick={() => input.current?.click()} disabled={uploading > 0}>
          {uploading ? t({ km: "កំពុងផ្ទុក {n}…", en: "Uploading {n}…" }, { n: uploading }) : `↑ ${t({ km: "ផ្ទុករូបភាពឡើង", en: "Upload images" })}`}
        </Btn>
        <input ref={input} type="file" accept={ACCEPT} multiple hidden onChange={(e) => { if (e.target.files?.length) void upload(e.target.files); e.target.value = ""; }} />
      </div>
      {errors.map((e) => <p key={e} className="rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger">{e}</p>)}
      <div className={`grid grid-cols-2 gap-3 rounded-2xl sm:grid-cols-3 lg:grid-cols-5 ${drag ? "outline-dashed outline-2 outline-bronze" : ""}`}>
        {items.map((m) => (
          <button key={m.id} type="button" onClick={() => onPick(m)}
            className={`group overflow-hidden rounded-xl bg-white text-left ring-2 transition ${selectedId === m.id ? "ring-bronze" : "ring-transparent hover:ring-forest/30"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.thumbUrl} alt={m.altText} className="aspect-[4/3] w-full object-cover" loading="lazy" />
            <span className="block truncate px-2 py-1.5 text-[11px] text-obsidian/60">{m.originalName ?? m.path.split("/").pop()}</span>
            {!m.altText && <span className="block px-2 pb-1.5 text-[10px] font-bold text-warning">{t({ km: "ខ្វះអត្ថបទជំនួស", en: "No alt text" })}</span>}
          </button>
        ))}
        {!items.length && (
          <p className="col-span-full rounded-xl border-2 border-dashed border-stone p-10 text-center text-sm text-obsidian/50">
            {t({ km: "អូសរូបភាពមកទីនេះ ឬចុច ផ្ទុករូបភាពឡើង", en: "Drop images here, or press Upload images" })}
          </p>
        )}
      </div>
      {total > 40 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          <Btn disabled={page <= 1} onClick={() => setPage(page - 1)}>←</Btn>
          <span className="text-obsidian/60">{page} / {Math.ceil(total / 40)}</span>
          <Btn disabled={page >= Math.ceil(total / 40)} onClick={() => setPage(page + 1)}>→</Btn>
        </div>
      )}
    </div>
  );
}

/** Modal around MediaGrid. Calls onPick and closes. */
export function MediaPicker({ open, onClose, onPick, title }: { open: boolean; onClose: () => void; onPick: (m: MediaItem) => void; title?: string }) {
  const t = useT();
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label={title ?? t({ km: "ជ្រើសរូបភាព", en: "Choose an image" })}
      className="fixed inset-0 z-50 flex items-end justify-center bg-obsidian/50 p-0 sm:items-center sm:p-6" onClick={onClose}>
      <div className="max-h-[90dvh] w-full max-w-5xl overflow-y-auto rounded-t-2xl bg-[#F4F2EC] p-5 shadow-e3 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-obsidian">{title ?? t({ km: "ជ្រើសរូបភាព", en: "Choose an image" })}</h2>
          <Btn kind="ghost" onClick={onClose} aria-label={t({ km: "បិទ", en: "Close" })}>✕</Btn>
        </div>
        <MediaGrid onPick={(m) => { onPick(m); onClose(); }} />
      </div>
    </div>
  );
}

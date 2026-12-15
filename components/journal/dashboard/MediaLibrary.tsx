"use client";

import { useState } from "react";
import { useT } from "@/lib/journal/dash-i18n";
import { MediaGrid } from "./MediaPicker";
import { api, Btn, Field, Input, Notice, PageTitle, Panel, Textarea } from "./ui";
import type { MediaItem } from "./upload";

export function MediaLibrary() {
  const t = useT();
  const [sel, setSel] = useState<MediaItem | null>(null);
  const [alt, setAlt] = useState("");
  const [caption, setCaption] = useState("");
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [refresh, setRefresh] = useState(0);

  const pick = (m: MediaItem) => { setSel(m); setAlt(m.altText); setCaption(m.caption); setMsg(null); };

  async function save() {
    if (!sel) return;
    const res = await api<{ media: MediaItem }>("/api/journal/media/update", { mediaId: sel.id, alt, caption });
    if (res.ok) { setSel(res.data.media); setRefresh((n) => n + 1); setMsg({ kind: "success", text: t({ km: "បានរក្សាទុក។", en: "Saved." }) }); }
    else setMsg({ kind: "error", text: res.status === 403 ? t({ km: "អ្នកអាចកែតែរូបភាពរបស់អ្នកប៉ុណ្ណោះ។", en: "You can only edit your own uploads." }) : t({ km: "រក្សាទុកមិនបានទេ។", en: "Could not save." }) });
  }

  async function remove() {
    if (!sel || !window.confirm(t({ km: "លុបរូបភាពនេះ?", en: "Delete this image?" }))) return;
    const res = await api<{ usages?: { kind: string; label: string }[] }>("/api/journal/media/delete", { mediaId: sel.id });
    if (res.ok) { setSel(null); setRefresh((n) => n + 1); setMsg({ kind: "success", text: t({ km: "បានលុប។", en: "Deleted." }) }); return; }
    if (res.status === 409) {
      const where = (res.data.usages ?? []).map((u) => u.label).join(", ");
      setMsg({ kind: "error", text: t({ km: "រូបភាពនេះកំពុងប្រើក្នុង៖ {w}", en: "This image is in use: {w}" }, { w: where }) });
    } else setMsg({ kind: "error", text: t({ km: "លុបមិនបានទេ។", en: "Could not delete." }) });
  }

  return (
    <div>
      <PageTitle title={t({ km: "បណ្ណាល័យរូបភាព", en: "Media library" })}
        lead={t({ km: "JPEG, PNG ឬ WebP រហូតដល់ ១០ MB។ ទំហំតូចៗត្រូវបានបង្កើតដោយស្វ័យប្រវត្តិ។", en: "JPEG, PNG or WebP up to 10 MB. Smaller sizes are made automatically." })} />
      {msg && <div className="mb-4"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <MediaGrid onPick={pick} selectedId={sel?.id} refreshKey={refresh} />
        {sel ? (
          <Panel title={sel.originalName ?? t({ km: "រូបភាព", en: "Image" })} className="self-start xl:sticky xl:top-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sel.thumbUrl} alt={sel.altText} className="mb-3 w-full rounded-xl" />
            <p className="mb-3 text-xs text-obsidian/50">{sel.width} × {sel.height} · {sel.fileType} · {(sel.sizeBytes / 1024).toFixed(0)} KB</p>
            <div className="flex flex-col gap-3">
              <Field label={t({ km: "អត្ថបទជំនួស", en: "Alt text" })} count={[alt.length, 300]}><Input value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={300} /></Field>
              <Field label={t({ km: "ចំណងជើងរូបភាព", en: "Caption" })}><Textarea rows={2} value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={500} /></Field>
              <div className="flex gap-2">
                <Btn kind="primary" onClick={() => void save()}>{t({ km: "រក្សាទុក", en: "Save" })}</Btn>
                <Btn onClick={() => { void navigator.clipboard?.writeText(sel.url); }}>{t({ km: "ចម្លងតំណ", en: "Copy link" })}</Btn>
                <Btn kind="danger" className="ml-auto" onClick={() => void remove()}>{t({ km: "លុប", en: "Delete" })}</Btn>
              </div>
            </div>
          </Panel>
        ) : <p className="text-sm text-obsidian/50">{t({ km: "ជ្រើសរូបភាព ដើម្បីកែអត្ថបទជំនួស ឬលុប។", en: "Choose an image to edit its alt text or delete it." })}</p>}
      </div>
    </div>
  );
}

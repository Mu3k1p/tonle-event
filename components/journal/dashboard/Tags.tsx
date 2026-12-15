"use client";

import { useCallback, useEffect, useState } from "react";
import { useT } from "@/lib/journal/dash-i18n";
import { api, Btn, Input, Notice, PageTitle } from "./ui";

type Tag = { id: string; name: string; slug: string; articleCount: number };

export function Tags() {
  const t = useT();
  const [items, setItems] = useState<Tag[]>([]);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const load = useCallback(async () => { const r = await api<{ items: Tag[] }>("/api/journal/tags", { op: "list", q: q || undefined }); if (r.ok) setItems(r.data.items); }, [q]);
  useEffect(() => { const h = setTimeout(load, 200); return () => clearTimeout(h); }, [load]);

  return (
    <div>
      <PageTitle title={t({ km: "ស្លាក", en: "Tags" })} lead={t({ km: "ស្លាកត្រូវបានបង្កើតនៅពេលអ្នកនិពន្ធប្រើវា។", en: "Tags are created when writers use them." })} />
      {msg && <div className="mb-4"><Notice kind="error">{msg}</Notice></div>}
      <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t({ km: "ស្វែងរកស្លាក", en: "Search tags" })} className="mb-4 max-w-sm" />
      <div className="overflow-hidden rounded-2xl bg-white shadow-e1 ring-1 ring-stone/60">
        <ul className="divide-y divide-stone/60">
          {items.map((tag) => (
            <li key={tag.id} className="flex items-center gap-3 px-4 py-3 text-sm">
              {editing?.id === tag.id ? (
                <>
                  <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} maxLength={60} className="max-w-xs" autoFocus />
                  <Btn kind="primary" onClick={async () => {
                    const r = await api("/api/journal/tags", { op: "rename", id: tag.id, name: editing.name });
                    if (r.ok) { setEditing(null); setMsg(null); void load(); } else setMsg(r.data.message ?? t({ km: "មិនបានសម្រេច។", en: "That did not work." }));
                  }}>{t({ km: "រក្សាទុក", en: "Save" })}</Btn>
                  <Btn kind="ghost" onClick={() => setEditing(null)}>{t({ km: "បោះបង់", en: "Cancel" })}</Btn>
                </>
              ) : (
                <>
                  <span className="font-semibold text-obsidian">#{tag.name}</span>
                  <span className="text-xs text-obsidian/50">{t({ km: "អត្ថបទ {n}", en: "{n} articles" }, { n: tag.articleCount })}</span>
                  <span className="ml-auto flex gap-2">
                    <Btn kind="ghost" onClick={() => setEditing({ id: tag.id, name: tag.name })}>{t({ km: "ប្តូរឈ្មោះ", en: "Rename" })}</Btn>
                    <Btn kind="danger" onClick={async () => {
                      if (!window.confirm(t({ km: "លុប #{n}? វានឹងត្រូវដកចេញពីអត្ថបទទាំងអស់។", en: "Delete #{n}? It is removed from every article." }, { n: tag.name }))) return;
                      await api("/api/journal/tags", { op: "delete", id: tag.id }); void load();
                    }}>{t({ km: "លុប", en: "Delete" })}</Btn>
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
        {!items.length && <p className="p-8 text-center text-sm text-obsidian/50">{t({ km: "មិនទាន់មានស្លាកទេ។", en: "No tags yet." })}</p>}
      </div>
    </div>
  );
}

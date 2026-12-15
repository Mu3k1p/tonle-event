"use client";

import { useCallback, useEffect, useState } from "react";
import { useT } from "@/lib/journal/dash-i18n";
import { api, Btn, Field, Input, Notice, PageTitle, Panel, Select, Textarea, Toggle } from "./ui";

type Cat = { id: string; name: string; slug: string; description: string; is_active: boolean; articleCount: number };
const EMPTY = { id: "", name: "", slug: "", description: "", isActive: true };

export function Pillars() {
  const t = useT();
  const [items, setItems] = useState<Cat[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [moveTo, setMoveTo] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => { const r = await api<{ items: Cat[] }>("/api/journal/categories", { op: "list" }); if (r.ok) setItems(r.data.items); }, []);
  useEffect(() => { void load(); }, [load]);

  async function save() {
    const r = await api("/api/journal/categories", { op: "save", id: form.id || undefined, name: form.name, slug: form.slug, description: form.description, isActive: form.isActive, coverId: null });
    if (r.ok) { setForm(EMPTY); setMsg({ kind: "success", text: t({ km: "បានរក្សាទុក។", en: "Saved." }) }); void load(); }
    else setMsg({ kind: "error", text: r.data.message ?? t({ km: "រក្សាទុកមិនបានទេ។", en: "Could not save." }) });
  }
  async function move(i: number, d: number) {
    const n = [...items]; [n[i], n[i + d]] = [n[i + d], n[i]]; setItems(n);
    await api("/api/journal/categories", { op: "reorder", ids: n.map((c) => c.id) });
  }
  async function remove(c: Cat) {
    if (!window.confirm(t({ km: "លុបប្រធានបទ «{n}»?", en: "Delete the pillar “{n}”?" }, { n: c.name }))) return;
    const r = await api<{ count?: number }>("/api/journal/categories", { op: "delete", id: c.id, moveTo: moveTo[c.id] || undefined });
    if (r.ok) { setMsg({ kind: "success", text: t({ km: "បានលុប។", en: "Deleted." }) }); void load(); }
    else if (r.data.error === "in_use") setMsg({ kind: "error", text: t({ km: "ប្រធានបទនេះមានអត្ថបទ {n}។ ជ្រើសប្រធានបទដែលត្រូវផ្លាស់ទីទៅ ជាមុនសិន។", en: "This pillar has {n} articles. Choose where to move them first." }, { n: r.data.count ?? 0 }) });
    else setMsg({ kind: "error", text: r.data.message ?? t({ km: "លុបមិនបានទេ។", en: "Could not delete." }) });
  }

  return (
    <div>
      <PageTitle title={t({ km: "ប្រធានបទ", en: "Pillars" })} lead={t({ km: "លំដាប់នៅទីនេះ គឺជាលំដាប់នៅលើទំព័រដើម។", en: "The order here is the order on the homepage." })} />
      {msg && <div className="mb-4"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-3">
          {items.map((c, i) => (
            <div key={c.id} className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-e1 ring-1 ring-stone/60 sm:flex-row sm:items-center">
              <div className="flex gap-1">
                <Btn kind="ghost" disabled={i === 0} onClick={() => void move(i, -1)} aria-label="Up">↑</Btn>
                <Btn kind="ghost" disabled={i === items.length - 1} onClick={() => void move(i, 1)} aria-label="Down">↓</Btn>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-obsidian">{c.name} {!c.is_active && <span className="text-xs font-normal text-warning">({t({ km: "លាក់", en: "hidden" })})</span>}</p>
                <p className="text-xs text-obsidian/50">/{c.slug} · {t({ km: "អត្ថបទ {n}", en: "{n} articles" }, { n: c.articleCount })}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Btn onClick={() => setForm({ id: c.id, name: c.name, slug: c.slug, description: c.description, isActive: c.is_active })}>{t({ km: "កែ", en: "Edit" })}</Btn>
                {c.articleCount > 0 && (
                  <Select value={moveTo[c.id] ?? ""} onChange={(e) => setMoveTo({ ...moveTo, [c.id]: e.target.value })} className="!w-40 text-xs" aria-label={t({ km: "ផ្លាស់ទីអត្ថបទទៅ", en: "Move articles to" })}>
                    <option value="">{t({ km: "ផ្លាស់ទីទៅ…", en: "Move to…" })}</option>
                    {items.filter((x) => x.id !== c.id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </Select>
                )}
                <Btn kind="danger" onClick={() => void remove(c)}>{t({ km: "លុប", en: "Delete" })}</Btn>
              </div>
            </div>
          ))}
        </div>
        <Panel title={form.id ? t({ km: "កែប្រធានបទ", en: "Edit pillar" }) : t({ km: "ប្រធានបទថ្មី", en: "New pillar" })} className="self-start">
          <div className="flex flex-col gap-3">
            <Field label={t({ km: "ឈ្មោះ", en: "Name" })}><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={80} /></Field>
            <Field label={t({ km: "អាសយដ្ឋាន", en: "Address" })} hint={t({ km: "ទុកទទេ ដើម្បីបង្កើតពីឈ្មោះ។", en: "Leave empty to make one from the name." })}><Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} maxLength={80} /></Field>
            <Field label={t({ km: "ការពិពណ៌នា", en: "Description" })} count={[form.description.length, 500]}><Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={500} /></Field>
            <Toggle checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} label={t({ km: "បង្ហាញលើគេហទំព័រ", en: "Show on the site" })} />
            <div className="flex gap-2">
              <Btn kind="primary" disabled={!form.name.trim()} onClick={() => void save()}>{t({ km: "រក្សាទុក", en: "Save" })}</Btn>
              {form.id && <Btn kind="ghost" onClick={() => setForm(EMPTY)}>{t({ km: "បោះបង់", en: "Cancel" })}</Btn>}
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}

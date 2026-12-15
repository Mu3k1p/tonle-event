"use client";

import { useCallback, useEffect, useState } from "react";
import { useT } from "@/lib/journal/dash-i18n";
import type { JournalRole } from "@/lib/journal/workflow";
import { MediaPicker } from "./MediaPicker";
import { api, Btn, Field, Input, Notice, PageTitle, Panel, Textarea } from "./ui";

type Author = { id: string; name: string; slug: string; position: string; biography: string; profile_image_id: string | null; user_id: string | null; articleCount: number };
const EMPTY = { id: "", name: "", position: "", biography: "", profileImageId: null as string | null, preview: "" };

export function Authors({ role, userId }: { role: JournalRole; userId: string }) {
  const t = useT();
  const [items, setItems] = useState<Author[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [picker, setPicker] = useState(false);
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const editor = role === "admin" || role === "editor";
  const load = useCallback(async () => { const r = await api<{ items: Author[] }>("/api/journal/authors", { op: "list" }); if (r.ok) setItems(r.data.items); }, []);
  useEffect(() => { void load(); }, [load]);
  const mayEdit = (a: Author) => editor || a.user_id === userId;

  async function save() {
    const r = await api("/api/journal/authors", { op: "save", id: form.id || undefined, name: form.name, position: form.position, biography: form.biography, profileImageId: form.profileImageId });
    if (r.ok) { setForm(EMPTY); setMsg({ kind: "success", text: t({ km: "បានរក្សាទុក។", en: "Saved." }) }); void load(); }
    else setMsg({ kind: "error", text: r.data.message ?? t({ km: "រក្សាទុកមិនបានទេ។", en: "Could not save." }) });
  }

  return (
    <div>
      <PageTitle title={t({ km: "អ្នកនិពន្ធ", en: "Authors" })} lead={t({ km: "ឈ្មោះ និងប្រវត្តិរូបដែលបង្ហាញនៅក្រោមអត្ថបទ។", en: "Names and short bios shown under articles." })} />
      {msg && <div className="mb-4"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((a) => (
            <div key={a.id} className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-e1 ring-1 ring-stone/60">
              <p className="font-bold text-obsidian">{a.name}</p>
              <p className="text-xs text-obsidian/50">{a.position || "—"} · {t({ km: "អត្ថបទ {n}", en: "{n} articles" }, { n: a.articleCount })}</p>
              {a.biography && <p className="line-clamp-3 text-sm text-obsidian/70">{a.biography}</p>}
              <div className="mt-auto flex gap-2 pt-2">
                {mayEdit(a) && <Btn onClick={() => setForm({ id: a.id, name: a.name, position: a.position, biography: a.biography, profileImageId: a.profile_image_id, preview: "" })}>{t({ km: "កែ", en: "Edit" })}</Btn>}
                {editor && a.articleCount === 0 && <Btn kind="danger" onClick={async () => {
                  if (!window.confirm(t({ km: "លុប {n}?", en: "Delete {n}?" }, { n: a.name }))) return;
                  const r = await api("/api/journal/authors", { op: "delete", id: a.id });
                  if (r.ok) void load(); else setMsg({ kind: "error", text: r.data.message ?? "" });
                }}>{t({ km: "លុប", en: "Delete" })}</Btn>}
              </div>
            </div>
          ))}
        </div>
        {(editor || form.id) && (
          <Panel title={form.id ? t({ km: "កែអ្នកនិពន្ធ", en: "Edit author" }) : t({ km: "អ្នកនិពន្ធថ្មី", en: "New author" })} className="self-start">
            <div className="flex flex-col gap-3">
              <Field label={t({ km: "ឈ្មោះ", en: "Name" })}><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={120} /></Field>
              <Field label={t({ km: "តួនាទី", en: "Position" })}><Input value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} maxLength={120} /></Field>
              <Field label={t({ km: "ប្រវត្តិរូប", en: "Biography" })} count={[form.biography.length, 1500]}><Textarea rows={4} value={form.biography} onChange={(e) => setForm({ ...form, biography: e.target.value })} maxLength={1500} /></Field>
              <div className="flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {form.preview && <img src={form.preview} alt="" className="h-10 w-10 rounded-full object-cover" />}
                <Btn onClick={() => setPicker(true)}>{form.profileImageId ? t({ km: "ប្តូររូបថត", en: "Change photo" }) : t({ km: "បន្ថែមរូបថត", en: "Add photo" })}</Btn>
                {form.profileImageId && <Btn kind="ghost" onClick={() => setForm({ ...form, profileImageId: null, preview: "" })}>✕</Btn>}
              </div>
              <div className="flex gap-2">
                <Btn kind="primary" disabled={!form.name.trim()} onClick={() => void save()}>{t({ km: "រក្សាទុក", en: "Save" })}</Btn>
                {form.id && <Btn kind="ghost" onClick={() => setForm(EMPTY)}>{t({ km: "បោះបង់", en: "Cancel" })}</Btn>}
              </div>
            </div>
          </Panel>
        )}
      </div>
      <MediaPicker open={picker} onClose={() => setPicker(false)} onPick={(m) => setForm((f) => ({ ...f, profileImageId: m.id, preview: m.thumbUrl }))} />
    </div>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "@/lib/journal/dash-i18n";
import { EditorField, type EditorHandle } from "./EditorField";
import { MediaPicker } from "./MediaPicker";
import { api, Btn, Field, Input, Notice, PageTitle, Textarea, Toggle } from "./ui";
import type { MediaItem } from "./upload";

type Page = { slug: "about" | "privacy"; title: string; intro: string; body: Record<string, unknown>; needs_review: boolean; updated_at: string };

export function PagesEditor() {
  const t = useT();
  const [pages, setPages] = useState<Page[]>([]);
  const [slug, setSlug] = useState<"about" | "privacy">("about");
  const [form, setForm] = useState<Page | null>(null);
  const [key, setKey] = useState(0);
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [picker, setPicker] = useState<null | ((m: MediaItem) => void)>(null);
  const ref = useRef<EditorHandle>(null);

  const load = useCallback(async () => {
    const r = await api<{ items: Page[] }>("/api/journal/pages", { op: "list" });
    if (r.ok) setPages(r.data.items);
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { const p = pages.find((x) => x.slug === slug); if (p) { setForm(p); setKey((k) => k + 1); } }, [pages, slug]);

  const pickImage = useCallback(() => new Promise<MediaItem | null>((resolve) => setPicker(() => resolve)), []);

  async function save() {
    if (!form) return;
    const body = (await ref.current?.save()) ?? form.body;
    const r = await api("/api/journal/pages", { op: "save", slug, title: form.title, intro: form.intro, body, needsReview: form.needs_review });
    if (r.ok) { setMsg({ kind: "success", text: t({ km: "បានរក្សាទុក។", en: "Saved." }) }); void load(); }
    else setMsg({ kind: "error", text: r.data.messages?.join(" ") ?? t({ km: "រក្សាទុកមិនបានទេ។", en: "Could not save." }) });
  }

  return (
    <div>
      <PageTitle title={t({ km: "ទំព័រ", en: "Pages" })}
        actions={<>
          {(["about", "privacy"] as const).map((s) => (
            <Btn key={s} kind={slug === s ? "primary" : "secondary"} onClick={() => setSlug(s)}>{s === "about" ? t({ km: "អំពី", en: "About" }) : t({ km: "ឯកជនភាព", en: "Privacy" })}</Btn>
          ))}
          <a href={`/journal/${slug}`} target="_blank" rel="noreferrer" className="inline-flex min-h-[38px] items-center rounded-pill border border-stone bg-white px-4 text-sm font-semibold">↗</a>
        </>} />
      {msg && <div className="mb-4"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
      {form && (
        <div className="flex flex-col gap-4">
          <Field label={t({ km: "ចំណងជើង", en: "Title" })}><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={200} /></Field>
          <Field label={t({ km: "សេចក្តីផ្តើម", en: "Intro" })} count={[form.intro.length, 300]}><Textarea rows={2} value={form.intro} onChange={(e) => setForm({ ...form, intro: e.target.value })} maxLength={300} /></Field>
          <Toggle checked={form.needs_review} onChange={(v) => setForm({ ...form, needs_review: v })} label={t({ km: "បង្ហាញថាជាសេចក្តីព្រាង (កំពុងត្រួតពិនិត្យ)", en: "Mark as a draft under review" })} />
          <EditorField key={key} ref={ref} initial={form.body} onChange={() => undefined} pickImage={pickImage} />
          <div><Btn kind="primary" onClick={() => void save()}>{t({ km: "រក្សាទុក", en: "Save" })}</Btn></div>
        </div>
      )}
      <MediaPicker open={Boolean(picker)} onClose={() => setPicker(null)} onPick={(m) => { picker?.(m); setPicker(null); }} />
    </div>
  );
}

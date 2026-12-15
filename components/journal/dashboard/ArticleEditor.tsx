"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ACTION_LABEL, MISSING_LABEL, useT, type Pair } from "@/lib/journal/dash-i18n";
import { timeAgo } from "@/lib/journal/format";
import type { JournalRole } from "@/lib/journal/workflow";
import { EditorField, type EditorHandle } from "./EditorField";
import { MediaPicker } from "./MediaPicker";
import { api, Btn, Field, Input, Notice, Select, StatusBadge, Textarea, Toggle } from "./ui";
import type { MediaItem } from "./upload";

type Reference = {
  title: string; sourceUrl: string; publisher: string; originalAuthor: string;
  publishedDate: string | null; accessedDate: string | null; sourceType: string; description: string;
};
type GalleryItem = { mediaId: string; caption: string; media: { thumbUrl: string } };

export type EditorArticle = {
  articleId: string | null; title: string; slug: string; excerpt: string; articleType: string; language: "km" | "en";
  categoryId: string; authorId: string | null; content: Record<string, unknown>; tags: string[];
  coverId: string | null; coverAlt: string; coverCaption: string; gallery: GalleryItem[]; references: Reference[];
  isFeatured: boolean; isSelected: boolean; selectedOrder: number;
  projectClient: string; projectClientApproved: boolean; projectIndustry: string; projectYear: number | null; projectDeliverables: string;
  seoTitle: string; seoDescription: string; canonicalUrl: string; socialImageId: string | null; allowIndexing: boolean;
  status?: string; updatedAt?: string; publishedAt?: string | null;
};

type Props = {
  role: JournalRole;
  initial: EditorArticle;
  canEdit: boolean;
  actions: { name: string; danger: boolean }[];
  options: { categories: { id: string; name: string; is_active: boolean }[]; authors: { id: string; name: string }[] };
  media: { cover: { thumbUrl: string } | null; social: { thumbUrl: string } | null };
  autosave: { payload: { title?: string; excerpt?: string; content?: Record<string, unknown> }; saved_at: string } | null;
};

const TYPES: Record<string, Pair> = {
  standard: { km: "អត្ថបទធម្មតា", en: "Standard" }, project: { km: "គម្រោង", en: "Project" }, process: { km: "ដំណើរការ", en: "Process" },
  insight: { km: "ទស្សនៈ", en: "Insight" }, announcement: { km: "សេចក្តីប្រកាស", en: "Announcement" }, service: { km: "សេវាកម្ម", en: "Service" }
};
const SOURCE_TYPES = ["article", "report", "book", "website", "video", "interview", "dataset", "other"];

export function ArticleEditor({ role, initial, canEdit, actions: initialActions, options, media, autosave }: Props) {
  const t = useT();
  const router = useRouter();
  const editorRef = useRef<EditorHandle>(null);
  const [a, setA] = useState<EditorArticle>(initial);
  const [editorKey, setEditorKey] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(initial.updatedAt ?? null);
  const [actions, setActions] = useState(initialActions);
  const [cover, setCover] = useState(media.cover);
  const [social, setSocial] = useState(media.social);
  const [picker, setPicker] = useState<null | ((m: MediaItem) => void)>(null);
  const [notice, setNotice] = useState<{ kind: "success" | "error" | "warning"; body: ReactNode } | null>(null);
  const [scheduleAt, setScheduleAt] = useState("");
  const [tagDraft, setTagDraft] = useState("");
  const [offerAutosave, setOfferAutosave] = useState(
    Boolean(autosave && initial.updatedAt && new Date(autosave.saved_at) > new Date(initial.updatedAt))
  );
  const [revisions, setRevisions] = useState<{ id: string; note: string; createdAt: string; editor: string | null; snapshot: Record<string, unknown> }[] | null>(null);

  const isEditor = role === "admin" || role === "editor";
  const readOnly = !canEdit;
  const set = <K extends keyof EditorArticle>(k: K, v: EditorArticle[K]) => { setA((p) => ({ ...p, [k]: v })); setDirty(true); };

  // Image picker opened from the editor's image block resolves a promise.
  const pickImage = useCallback(() => new Promise<MediaItem | null>((resolve) => {
    setPicker(() => (m: MediaItem) => resolve(m));
  }), []);

  // Leave-page warning while there are unsaved changes.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Private autosave every 15 seconds for saved articles.
  useEffect(() => {
    if (!a.articleId || readOnly) return;
    const timer = window.setInterval(async () => {
      if (!dirtyRef.current) return;
      const content = await editorRef.current?.save();
      await api("/api/journal/articles/autosave", { articleId: a.articleId, title: titleRef.current, excerpt: excerptRef.current, content });
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [a.articleId, readOnly]);
  const dirtyRef = useRef(dirty); dirtyRef.current = dirty;
  const titleRef = useRef(a.title); titleRef.current = a.title;
  const excerptRef = useRef(a.excerpt); excerptRef.current = a.excerpt;

  async function save(): Promise<string | null> {
    setSaving(true);
    setNotice(null);
    const content = (await editorRef.current?.save()) ?? a.content;
    const body = { ...a, content, gallery: a.gallery.map((g) => ({ mediaId: g.mediaId, caption: g.caption })) };
    const res = await api<{ articleId: string; slug: string; status: string; updatedAt: string }>("/api/journal/articles/save", body);
    setSaving(false);
    if (!res.ok) {
      const d = res.data;
      setNotice({ kind: "error", body: d.messages?.length ? <ul className="list-disc pl-4">{d.messages.map((m) => <li key={m}>{m}</li>)}</ul>
        : res.status === 403 ? t({ km: "អ្នកមិនអាចកែអត្ថបទនេះបានទេ។", en: "You cannot edit this article." })
        : (d as { issues?: { path: string; message: string }[] }).issues?.map((i) => `${i.path}: ${i.message}`).join(" · ") ?? t({ km: "រក្សាទុកមិនបានទេ។", en: "Could not save." }) });
      return null;
    }
    setA((p) => ({ ...p, content, articleId: res.data.articleId, slug: res.data.slug, status: res.data.status }));
    setDirty(false);
    setSavedAt(res.data.updatedAt);
    setOfferAutosave(false);
    if (!a.articleId) {
      router.replace(`/journal/dashboard/articles/${res.data.articleId}`);
      return res.data.articleId;
    }
    setNotice({ kind: "success", body: t({ km: "បានរក្សាទុក។", en: "Saved." }) });
    return res.data.articleId;
  }

  async function act(action: string) {
    if (action === "delete_permanently" && !window.confirm(t({ km: "លុបអត្ថបទនេះជាអចិន្ត្រៃយ៍? មិនអាចយកមកវិញបានទេ។", en: "Delete this article forever? This cannot be undone." }))) return;
    if (action === "schedule" && !scheduleAt) { setNotice({ kind: "warning", body: t({ km: "សូមជ្រើសថ្ងៃ និងម៉ោង។", en: "Choose a date and time first." }) }); return; }
    let id = a.articleId;
    if (dirty && canEdit) id = await save();
    if (!id) return;
    const res = await api<{ status: string; publishedAt: string | null }>("/api/journal/articles/action", {
      articleId: id, action, when: action === "schedule" ? new Date(scheduleAt).toISOString() : undefined
    });
    if (!res.ok) {
      const d = res.data;
      setNotice({ kind: "error", body: d.error === "not_ready"
        ? t({ km: "មុនពេលផ្សាយ សូមបន្ថែម៖ {x}", en: "Before publishing, add {x}." }, { x: (d.missing ?? []).map((m) => MISSING_LABEL[m] ? t(MISSING_LABEL[m]) : m).join(", ") })
        : d.error === "invalid_schedule" ? t({ km: "សូមជ្រើសពេលនៅថ្ងៃអនាគត។", en: "Choose a time in the future." })
        : res.status === 403 ? t({ km: "អ្នកមិនមានសិទ្ធិធ្វើសកម្មភាពនេះទេ។", en: "You do not have permission to do that." })
        : t({ km: "មិនបានសម្រេច។", en: "That did not work." }) });
      return;
    }
    if (action === "delete_permanently") { router.replace("/journal/dashboard/articles?status=trash"); return; }
    // Refresh available actions and status from the server.
    const fresh = await api<{ actions: { name: string; danger: boolean }[]; canEdit: boolean; article: EditorArticle }>("/api/journal/articles/get", { articleId: id });
    if (fresh.ok) {
      setActions(fresh.data.actions);
      setA((p) => ({ ...p, status: fresh.data.article.status, publishedAt: fresh.data.article.publishedAt }));
      if (fresh.data.canEdit !== canEdit) router.refresh();
    }
    setNotice({ kind: "success", body: `${t(ACTION_LABEL[action])} ✓` });
  }

  function restoreSnapshot(snapshot: Record<string, unknown>) {
    setA((p) => ({ ...p, title: String(snapshot.title ?? p.title), excerpt: String(snapshot.excerpt ?? p.excerpt), content: (snapshot.content as Record<string, unknown>) ?? p.content }));
    setEditorKey((k) => k + 1);
    setDirty(true);
    setNotice({ kind: "warning", body: t({ km: "បានដាក់កំណែចាស់ចូល។ ចុច រក្សាទុក ដើម្បីប្រើវា។", en: "Older version loaded. Press Save to keep it." }) });
  }

  function addTags(raw: string) {
    const parts = raw.split(",").map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return;
    const have = new Set(a.tags.map((x) => x.toLowerCase()));
    set("tags", [...a.tags, ...parts.filter((p) => !have.has(p.toLowerCase()))].slice(0, 30));
    setTagDraft("");
  }

  const publicUrl = a.slug && a.status === "published" ? `/journal/article/${a.slug}` : null;

  return (
    <div className="flex flex-col gap-5">
      {/* top bar */}
      <div className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-b border-stone/70 bg-[#F4F2EC]/95 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8 lg:top-0">
        <Link href="/journal/dashboard/articles" className="text-sm font-semibold text-obsidian/60 hover:text-forest">← {t({ km: "អត្ថបទ", en: "Articles" })}</Link>
        {a.status && <StatusBadge status={a.status} />}
        <span className="text-xs text-obsidian/50">
          {saving ? t({ km: "កំពុងរក្សាទុក…", en: "Saving…" }) : dirty ? t({ km: "មានការផ្លាស់ប្តូរមិនទាន់រក្សាទុក", en: "Unsaved changes" })
            : savedAt ? t({ km: "បានរក្សាទុក {t}", en: "Saved {t}" }, { t: timeAgo(savedAt, t.lang) }) : ""}
        </span>
        <div className="ml-auto flex gap-2">
          {a.articleId && <a href={`/journal/dashboard/articles/${a.articleId}/preview`} target="_blank" rel="noreferrer" className="inline-flex min-h-[38px] items-center rounded-pill border border-stone bg-white px-4 text-sm font-semibold text-obsidian hover:border-forest/40">{t({ km: "មើលជាមុន", en: "Preview" })}</a>}
          {publicUrl && <a href={publicUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-[38px] items-center rounded-pill border border-stone bg-white px-4 text-sm font-semibold text-obsidian hover:border-forest/40">{t({ km: "មើលលើគេហទំព័រ ↗", en: "View live ↗" })}</a>}
          {canEdit && <Btn kind="primary" onClick={() => void save()} disabled={saving}>{t({ km: "រក្សាទុក", en: "Save" })}</Btn>}
        </div>
      </div>

      {notice && <Notice kind={notice.kind}>{notice.body}</Notice>}
      {readOnly && <Notice kind="warning">{a.status === "trash"
        ? t({ km: "អត្ថបទនេះនៅក្នុងធុងសំរាម។ ស្តារវាឡើងវិញ ដើម្បីកែ។", en: "This article is in the Trash. Restore it to edit." })
        : t({ km: "អ្នកអាចមើលអត្ថបទនេះ ប៉ុន្តែមិនអាចកែបានទេ។", en: "You can read this article but not edit it." })}</Notice>}
      {offerAutosave && autosave && (
        <Notice kind="warning">
          <span>{t({ km: "មានការផ្លាស់ប្តូរដែលមិនទាន់រក្សាទុកពី {t}។", en: "You have unsaved changes from {t}." }, { t: timeAgo(autosave.saved_at, t.lang) })} </span>
          <button type="button" className="font-bold underline" onClick={() => { restoreSnapshot(autosave.payload as Record<string, unknown>); setOfferAutosave(false); }}>{t({ km: "ស្តារ", en: "Restore" })}</button>
          <span> · </span>
          <button type="button" className="underline" onClick={async () => { await api("/api/journal/articles/autosave", { articleId: a.articleId, discard: true }); setOfferAutosave(false); }}>{t({ km: "បោះបង់", en: "Discard" })}</button>
        </Notice>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        {/* writing column */}
        <div className="flex min-w-0 flex-col gap-4">
          <textarea value={a.title} onChange={(e) => set("title", e.target.value.replace(/\n/g, " "))} readOnly={readOnly} rows={2} maxLength={200}
            placeholder={t({ km: "ចំណងជើងអត្ថបទ", en: "Article title" })} aria-label={t({ km: "ចំណងជើង", en: "Title" })}
            lang={a.language}
            className="w-full resize-none bg-transparent text-3xl font-extrabold leading-tight text-obsidian placeholder:text-obsidian/25 focus:outline-none sm:text-4xl" />
          <Field label={t({ km: "សេចក្តីសង្ខេប", en: "Summary" })} hint={t({ km: "បង្ហាញនៅលើកាត និងក្នុងលទ្ធផលស្វែងរក។", en: "Shown on cards and in search results." })} count={[a.excerpt.length, 300]}>
            <Textarea value={a.excerpt} onChange={(e) => set("excerpt", e.target.value)} readOnly={readOnly} rows={2} maxLength={300} lang={a.language} />
          </Field>
          <EditorField key={editorKey} ref={editorRef} initial={a.content} readOnly={readOnly} onChange={() => setDirty(true)} pickImage={pickImage} />
        </div>

        {/* side panels */}
        <aside className="flex min-w-0 flex-col gap-4">
          <Side title={t({ km: "ការផ្សាយ", en: "Publishing" })} open>
            {a.articleId ? (
              <div className="flex flex-col gap-2">
                {a.publishedAt && <p className="text-xs text-obsidian/60">{a.status === "scheduled" ? t({ km: "ផ្សាយនៅ", en: "Goes live" }) : t({ km: "បានផ្សាយ", en: "Published" })}: {new Date(a.publishedAt).toLocaleString(t.lang === "km" ? "km-KH" : "en-GB")}</p>}
                {actions.some((x) => x.name === "schedule") && (
                  <Field label={t({ km: "ពេលផ្សាយ", en: "Publish at" })}>
                    <Input type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} />
                  </Field>
                )}
                <div className="flex flex-wrap gap-2">
                  {actions.map((x) => (
                    <Btn key={x.name} kind={x.danger ? "danger" : ["publish", "approve_publish"].includes(x.name) ? "bronze" : "secondary"} onClick={() => void act(x.name)}>
                      {t(ACTION_LABEL[x.name])}
                    </Btn>
                  ))}
                </div>
                {role === "author" && a.status === "draft" && <p className="text-[11px] text-obsidian/50">{t({ km: "អ្នកនិពន្ធនាយកនឹងពិនិត្យ និងផ្សាយអត្ថបទរបស់អ្នក។", en: "An editor reviews and publishes your article." })}</p>}
              </div>
            ) : <p className="text-xs text-obsidian/60">{t({ km: "រក្សាទុកជាសេចក្តីព្រាងជាមុនសិន។", en: "Save it as a draft first." })}</p>}
          </Side>

          <Side title={t({ km: "ព័ត៌មានលម្អិត", en: "Details" })} open>
            <Field label={t({ km: "ប្រធានបទ", en: "Pillar" })}>
              <Select value={a.categoryId} onChange={(e) => set("categoryId", e.target.value)} disabled={readOnly}>
                {options.categories.map((c) => <option key={c.id} value={c.id}>{c.name}{c.is_active ? "" : " (hidden)"}</option>)}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t({ km: "ប្រភេទ", en: "Type" })}>
                <Select value={a.articleType} onChange={(e) => set("articleType", e.target.value)} disabled={readOnly}>
                  {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
                </Select>
              </Field>
              <Field label={t({ km: "ភាសា", en: "Language" })}>
                <Select value={a.language} onChange={(e) => set("language", e.target.value as "km" | "en")} disabled={readOnly}>
                  <option value="km">ខ្មែរ</option><option value="en">English</option>
                </Select>
              </Field>
            </div>
            {isEditor && (
              <Field label={t({ km: "អ្នកនិពន្ធ", en: "Author" })}>
                <Select value={a.authorId ?? ""} onChange={(e) => set("authorId", e.target.value || null)} disabled={readOnly}>
                  <option value="">{t({ km: "ខ្ញុំ", en: "Me" })}</option>
                  {options.authors.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </Select>
              </Field>
            )}
            <Field label={t({ km: "ស្លាក", en: "Tags" })} hint={t({ km: "បំបែកដោយក្បៀស ឬចុច Enter", en: "Separate with commas or press Enter" })}>
              <div className="flex flex-wrap gap-1.5 rounded-xl border border-stone bg-white p-2">
                {a.tags.map((tag) => (
                  <span key={tag} className="inline-flex items-center gap-1 rounded-pill bg-ivory px-2.5 py-1 text-xs text-obsidian">
                    #{tag}{!readOnly && <button type="button" aria-label={`Remove ${tag}`} className="text-obsidian/40 hover:text-danger" onClick={() => set("tags", a.tags.filter((x) => x !== tag))}>✕</button>}
                  </span>
                ))}
                {!readOnly && <input value={tagDraft} onChange={(e) => { if (e.target.value.endsWith(",")) addTags(e.target.value); else setTagDraft(e.target.value); }}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTags(tagDraft); } }} onBlur={() => addTags(tagDraft)}
                  className="min-w-[80px] flex-1 bg-transparent text-sm focus:outline-none" aria-label={t({ km: "បន្ថែមស្លាក", en: "Add tag" })} />}
              </div>
            </Field>
            <Field label={t({ km: "អាសយដ្ឋាន (slug)", en: "Address (slug)" })} hint={t({ km: "ទុកទទេ ដើម្បីបង្កើតពីចំណងជើង។", en: "Leave empty to make one from the title." })}>
              <Input value={a.slug} onChange={(e) => set("slug", e.target.value)} readOnly={readOnly} placeholder="my-story" />
            </Field>
          </Side>

          <Side title={t({ km: "រូបក្រប", en: "Cover image" })} open>
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cover.thumbUrl} alt="" className="aspect-[16/10] w-full rounded-xl object-cover" />
            ) : <div className="grid aspect-[16/10] place-items-center rounded-xl border-2 border-dashed border-stone text-xs text-obsidian/50">{t({ km: "មិនទាន់មានរូបក្រប", en: "No cover yet" })}</div>}
            {!readOnly && (
              <div className="flex gap-2">
                <Btn onClick={() => setPicker(() => (m: MediaItem) => { setCover(m); set("coverId", m.id); if (!a.coverAlt) set("coverAlt", m.altText); })}>{cover ? t({ km: "ប្តូរ", en: "Replace" }) : t({ km: "ជ្រើសរូបភាព", en: "Choose image" })}</Btn>
                {cover && <Btn kind="ghost" onClick={() => { setCover(null); set("coverId", null); }}>{t({ km: "ដកចេញ", en: "Remove" })}</Btn>}
              </div>
            )}
            <Field label={t({ km: "អត្ថបទជំនួស", en: "Alt text" })} hint={t({ km: "ពិពណ៌នារូបភាពសម្រាប់អ្នកដែលមើលមិនឃើញ។", en: "Describe the image for people who cannot see it." })} count={[a.coverAlt.length, 300]}>
              <Input value={a.coverAlt} onChange={(e) => set("coverAlt", e.target.value)} readOnly={readOnly} maxLength={300} />
            </Field>
            <Field label={t({ km: "ចំណងជើងរូបភាព", en: "Caption" })}>
              <Input value={a.coverCaption} onChange={(e) => set("coverCaption", e.target.value)} readOnly={readOnly} maxLength={300} />
            </Field>
          </Side>

          {isEditor && (
            <Side title={t({ km: "ទំព័រដើម", en: "Homepage" })}>
              <Toggle checked={a.isFeatured} onChange={(v) => set("isFeatured", v)} label={t({ km: "អត្ថបទពិសេស (មួយគត់)", en: "Featured story (only one)" })} />
              <Toggle checked={a.isSelected} onChange={(v) => set("isSelected", v)} label={t({ km: "បង្ហាញនៅផ្នែកខាងលើនៃទំព័រដើម", en: "Show near the top of the front page" })} />
              {a.isSelected && (
                <Field label={t({ km: "លំដាប់", en: "Order" })}>
                  <Input type="number" min={0} max={999} value={a.selectedOrder} onChange={(e) => set("selectedOrder", Number(e.target.value) || 0)} />
                </Field>
              )}
            </Side>
          )}

          {a.articleType === "project" && (
            <Side title={t({ km: "ព័ត៌មានគម្រោង", en: "Project details" })} open>
              <Field label={t({ km: "អតិថិជន", en: "Client" })}><Input value={a.projectClient} onChange={(e) => set("projectClient", e.target.value)} readOnly={readOnly} maxLength={150} /></Field>
              <Toggle checked={a.projectClientApproved} onChange={(v) => set("projectClientApproved", v)} label={t({ km: "អតិថិជនយល់ព្រមឱ្យបង្ហាញឈ្មោះ", en: "Client agreed to be named" })} />
              <div className="grid grid-cols-[1fr_100px] gap-3">
                <Field label={t({ km: "វិស័យ", en: "Industry" })}><Input value={a.projectIndustry} onChange={(e) => set("projectIndustry", e.target.value)} readOnly={readOnly} maxLength={120} /></Field>
                <Field label={t({ km: "ឆ្នាំ", en: "Year" })}><Input type="number" min={1990} max={2100} value={a.projectYear ?? ""} onChange={(e) => set("projectYear", e.target.value ? Number(e.target.value) : null)} readOnly={readOnly} /></Field>
              </div>
              <Field label={t({ km: "ការងារដែលបានផ្តល់", en: "Deliverables" })} hint={t({ km: "មួយបន្ទាត់ ក្នុងមួយធាតុ", en: "One per line" })}>
                <Textarea rows={3} value={a.projectDeliverables} onChange={(e) => set("projectDeliverables", e.target.value)} readOnly={readOnly} />
              </Field>
            </Side>
          )}

          <Side title={`${t({ km: "វិចិត្រសាល", en: "Gallery" })} (${a.gallery.length})`}>
            {a.gallery.map((g, i) => (
              <div key={`${g.mediaId}-${i}`} className="flex gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g.media.thumbUrl} alt="" className="h-14 w-20 shrink-0 rounded-lg object-cover" />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <Input value={g.caption} placeholder={t({ km: "ចំណងជើងរូបភាព", en: "Caption" })} readOnly={readOnly}
                    onChange={(e) => set("gallery", a.gallery.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)))} />
                  {!readOnly && (
                    <div className="flex gap-2 text-xs">
                      <button type="button" disabled={i === 0} className="text-obsidian/50 hover:text-forest disabled:opacity-30" onClick={() => { const n = [...a.gallery]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; set("gallery", n); }}>↑</button>
                      <button type="button" disabled={i === a.gallery.length - 1} className="text-obsidian/50 hover:text-forest disabled:opacity-30" onClick={() => { const n = [...a.gallery]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; set("gallery", n); }}>↓</button>
                      <button type="button" className="ml-auto text-danger" onClick={() => set("gallery", a.gallery.filter((_, j) => j !== i))}>{t({ km: "ដកចេញ", en: "Remove" })}</button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {!readOnly && <Btn onClick={() => setPicker(() => (m: MediaItem) => set("gallery", [...a.gallery, { mediaId: m.id, caption: m.caption, media: m }]))}>+ {t({ km: "បន្ថែមរូបភាព", en: "Add image" })}</Btn>}
          </Side>

          <Side title={`${t({ km: "ប្រភព", en: "Sources" })} (${a.references.length})`}>
            <p className="text-[11px] text-obsidian/50">{t({ km: "ដាក់ឈ្មោះអ្នកបោះពុម្ពដើម ពេលប្រើព័ត៌មានពីខាងក្រៅ។", en: "Credit the original publisher whenever you use outside information." })}</p>
            {a.references.map((r, i) => {
              const upd = (patch: Partial<Reference>) => set("references", a.references.map((x, j) => (j === i ? { ...x, ...patch } : x)));
              return (
                <div key={i} className="flex flex-col gap-2 rounded-xl bg-ivory/70 p-3">
                  <Input value={r.title} placeholder={t({ km: "ចំណងជើងប្រភព", en: "Source title" })} onChange={(e) => upd({ title: e.target.value })} readOnly={readOnly} />
                  <Input value={r.sourceUrl} placeholder="https://" onChange={(e) => upd({ sourceUrl: e.target.value })} readOnly={readOnly} />
                  <div className="grid grid-cols-2 gap-2">
                    <Input value={r.publisher} placeholder={t({ km: "អ្នកបោះពុម្ព", en: "Publisher" })} onChange={(e) => upd({ publisher: e.target.value })} readOnly={readOnly} />
                    <Select value={r.sourceType} onChange={(e) => upd({ sourceType: e.target.value })} disabled={readOnly}>
                      {SOURCE_TYPES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </Select>
                  </div>
                  {!readOnly && <button type="button" className="self-end text-xs text-danger" onClick={() => set("references", a.references.filter((_, j) => j !== i))}>{t({ km: "ដកចេញ", en: "Remove" })}</button>}
                </div>
              );
            })}
            {!readOnly && <Btn onClick={() => set("references", [...a.references, { title: "", sourceUrl: "", publisher: "", originalAuthor: "", publishedDate: null, accessedDate: new Date().toISOString().slice(0, 10), sourceType: "article", description: "" }])}>+ {t({ km: "បន្ថែមប្រភព", en: "Add source" })}</Btn>}
          </Side>

          <Side title="SEO">
            <div className="rounded-xl bg-white p-3 ring-1 ring-stone">
              <p className="truncate text-sm text-[#1a0dab]">{a.seoTitle || a.title || "…"}</p>
              <p className="truncate text-[11px] text-success">/journal/article/{a.slug || "…"}</p>
              <p className="line-clamp-2 text-xs text-obsidian/60">{a.seoDescription || a.excerpt}</p>
            </div>
            <Field label={t({ km: "ចំណងជើង SEO", en: "SEO title" })} count={[a.seoTitle.length, 70]}><Input value={a.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} readOnly={readOnly} maxLength={70} placeholder={a.title} /></Field>
            <Field label={t({ km: "ការពិពណ៌នា SEO", en: "SEO description" })} count={[a.seoDescription.length, 160]}><Textarea rows={2} value={a.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} readOnly={readOnly} maxLength={160} placeholder={a.excerpt} /></Field>
            <Field label={t({ km: "អាសយដ្ឋានដើម (canonical)", en: "Canonical address" })}><Input value={a.canonicalUrl} onChange={(e) => set("canonicalUrl", e.target.value)} readOnly={readOnly} placeholder="https://" /></Field>
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {social && <img src={social.thumbUrl} alt="" className="h-10 w-16 rounded-lg object-cover" />}
              {!readOnly && <Btn onClick={() => setPicker(() => (m: MediaItem) => { setSocial(m); set("socialImageId", m.id); })}>{t({ km: "រូបភាពសម្រាប់ចែករំលែក", en: "Sharing image" })}</Btn>}
              {social && !readOnly && <Btn kind="ghost" onClick={() => { setSocial(null); set("socialImageId", null); }}>✕</Btn>}
            </div>
            <Toggle checked={a.allowIndexing} onChange={(v) => set("allowIndexing", v)} label={t({ km: "អនុញ្ញាតឱ្យម៉ាស៊ីនស្វែងរកបង្ហាញ", en: "Let search engines list it" })} />
          </Side>

          {a.articleId && (
            <Side title={t({ km: "ប្រវត្តិកំណែ", en: "Version history" })} onOpen={async () => {
              if (revisions) return;
              const res = await api<{ items: typeof revisions }>("/api/journal/articles/revisions", { articleId: a.articleId });
              setRevisions(res.ok ? res.data.items ?? [] : []);
            }}>
              {!revisions ? <p className="text-xs text-obsidian/50">…</p> : !revisions.length ? <p className="text-xs text-obsidian/50">{t({ km: "មិនទាន់មានកំណែចាស់ទេ។", en: "No earlier versions yet." })}</p> : (
                <ul className="flex flex-col divide-y divide-stone/60">
                  {revisions.map((r) => (
                    <li key={r.id} className="flex items-center gap-2 py-2 text-xs">
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-obsidian">{timeAgo(r.createdAt, t.lang)} · {r.note}</span>
                        <span className="block truncate text-obsidian/50">{r.editor} · {String(r.snapshot.title ?? "")}</span>
                      </span>
                      {!readOnly && <button type="button" className="font-semibold text-forest hover:underline" onClick={() => restoreSnapshot(r.snapshot)}>{t({ km: "ប្រើកំណែនេះ", en: "Use this" })}</button>}
                    </li>
                  ))}
                </ul>
              )}
            </Side>
          )}
        </aside>
      </div>

      <MediaPicker open={Boolean(picker)} onClose={() => setPicker(null)} onPick={(m) => { picker?.(m); setPicker(null); }} />
    </div>
  );
}

function Side({ title, children, open = false, onOpen }: { title: ReactNode; children: ReactNode; open?: boolean; onOpen?: () => void }) {
  return (
    <details open={open} className="group rounded-2xl bg-white shadow-e1 ring-1 ring-stone/60" onToggle={(e) => { if ((e.target as HTMLDetailsElement).open) onOpen?.(); }}>
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-extrabold text-obsidian">
        {title}<span aria-hidden className="text-obsidian/40 transition group-open:rotate-180">⌄</span>
      </summary>
      <div className="flex flex-col gap-3 border-t border-stone/60 p-4">{children}</div>
    </details>
  );
}

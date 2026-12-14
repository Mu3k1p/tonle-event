"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useT, type Pair } from "@/lib/journal/dash-i18n";
import { timeAgo } from "@/lib/journal/format";
import { EditorField, type EditorHandle } from "./EditorField";
import { MediaPicker } from "./MediaPicker";
import { api, Btn, Field, Input, Notice, PageTitle, Panel, Select } from "./ui";
import type { MediaItem } from "./upload";

type Campaign = { id: string; subject: string; status: string; scheduled_for: string | null; sent_at: string | null; updated_at: string; recipients: number; sent: number; failed: number; clicked: number };
type Draft = { id?: string; subject: string; preheader: string; lang: "km" | "en"; intro: Record<string, unknown>; articleIds: string[] };
type Story = { id: string; title: string; thumb: string | null };

const STATUS: Record<string, Pair> = {
  draft: { km: "សេចក្តីព្រាង", en: "Draft" }, scheduled: { km: "បានកំណត់ពេល", en: "Scheduled" },
  sending: { km: "កំពុងផ្ញើ", en: "Sending" }, sent: { km: "បានផ្ញើ", en: "Sent" }
};
const NEW: Draft = { subject: "", preheader: "", lang: "km", intro: { blocks: [] }, articleIds: [] };

export function Newsletter() {
  const t = useT();
  const [tab, setTab] = useState<"campaigns" | "subscribers">("campaigns");
  const [list, setList] = useState<{ items: Campaign[]; activeSubscribers: number; emailReady: boolean } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [msg, setMsg] = useState<{ kind: "success" | "error" | "warning"; text: string } | null>(null);

  const load = useCallback(async () => {
    const r = await api<{ items: Campaign[]; activeSubscribers: number; emailReady: boolean }>("/api/journal/campaigns", { op: "list" });
    if (r.ok) setList(r.data);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function open(id: string) {
    const r = await api<{ campaign: { id: string; subject: string; preheader: string; body: { intro?: Record<string, unknown>; articleIds?: string[]; lang?: "km" | "en" } } }>("/api/journal/campaigns", { op: "get", id });
    if (r.ok) {
      const c = r.data.campaign;
      setDraft({ id: c.id, subject: c.subject, preheader: c.preheader, lang: c.body.lang ?? "km", intro: c.body.intro ?? { blocks: [] }, articleIds: c.body.articleIds ?? [] });
    }
  }

  if (draft) return <Composer initial={draft} activeSubscribers={list?.activeSubscribers ?? 0} emailReady={list?.emailReady ?? false}
    onClose={() => { setDraft(null); void load(); }} />;

  return (
    <div>
      <PageTitle title={t({ km: "ព្រឹត្តិប័ត្រ", en: "Newsletter" })}
        lead={list ? t({ km: "អ្នកជាវសកម្ម {n} នាក់", en: "{n} active subscribers" }, { n: list.activeSubscribers }) : undefined}
        actions={<Btn kind="primary" onClick={() => setDraft(NEW)}>+ {t({ km: "ព្រឹត្តិប័ត្រថ្មី", en: "New newsletter" })}</Btn>} />
      {list && !list.emailReady && (
        <div className="mb-4"><Notice kind="warning">{t({ km: "មិនទាន់កំណត់ Brevo ទេ។ អ៊ីមែលត្រូវបានបង្ហាញក្នុងកំណត់ហេតុម៉ាស៊ីនមេ ជំនួសឱ្យការផ្ញើ។", en: "Brevo is not set up yet. Emails are written to the server log instead of being sent." })}</Notice></div>
      )}
      {msg && <div className="mb-4"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
      <div className="mb-4 flex gap-1 border-b border-stone">
        {(["campaigns", "subscribers"] as const).map((x) => (
          <button key={x} type="button" onClick={() => setTab(x)} className={`border-b-2 px-3 pb-2.5 text-sm font-semibold ${tab === x ? "border-forest text-forest" : "border-transparent text-obsidian/50"}`}>
            {x === "campaigns" ? t({ km: "ព្រឹត្តិប័ត្រ", en: "Newsletters" }) : t({ km: "អ្នកជាវ", en: "Subscribers" })}
          </button>
        ))}
      </div>
      {tab === "campaigns" ? (
        <div className="overflow-hidden rounded-2xl bg-white shadow-e1 ring-1 ring-stone/60">
          <ul className="divide-y divide-stone/60">
            {list?.items.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => (["draft", "scheduled"].includes(c.status) ? void open(c.id) : undefined)}>
                  <span className="block truncate font-semibold text-obsidian">{c.subject}</span>
                  <span className="text-xs text-obsidian/50">
                    {c.status === "scheduled" && c.scheduled_for ? new Date(c.scheduled_for).toLocaleString(t.lang === "km" ? "km-KH" : "en-GB") : timeAgo(c.sent_at ?? c.updated_at, t.lang)}
                    {c.recipients > 0 && ` · ${t({ km: "ផ្ញើ {s}/{r}", en: "sent {s}/{r}" }, { s: c.sent, r: c.recipients })}`}
                    {c.failed > 0 && <span className="text-danger"> · {t({ km: "បរាជ័យ {n}", en: "{n} failed" }, { n: c.failed })}</span>}
                    {c.sent > 0 && ` · ${t({ km: "ចុច {n}", en: "{n} clicked" }, { n: c.clicked })}`}
                  </span>
                </button>
                <span className="rounded-pill bg-ivory px-2.5 py-0.5 text-[11px] font-bold text-forest">{t(STATUS[c.status] ?? STATUS.draft)}</span>
                {["draft", "scheduled"].includes(c.status) && (
                  <Btn kind="danger" onClick={async () => {
                    if (!window.confirm(t({ km: "លុបព្រឹត្តិប័ត្រនេះ?", en: "Delete this newsletter?" }))) return;
                    const r = await api("/api/journal/campaigns", { op: "delete", id: c.id });
                    setMsg(r.ok ? null : { kind: "error", text: t({ km: "លុបមិនបានទេ។", en: "Could not delete." }) }); void load();
                  }}>{t({ km: "លុប", en: "Delete" })}</Btn>
                )}
              </li>
            ))}
          </ul>
          {list && !list.items.length && <p className="p-8 text-center text-sm text-obsidian/50">{t({ km: "មិនទាន់មានព្រឹត្តិប័ត្រទេ។", en: "No newsletters yet." })}</p>}
        </div>
      ) : <Subscribers />}
    </div>
  );
}

function Composer({ initial, activeSubscribers, emailReady, onClose }: { initial: Draft; activeSubscribers: number; emailReady: boolean; onClose: () => void }) {
  const t = useT();
  const [d, setD] = useState<Draft>(initial);
  const [stories, setStories] = useState<Story[]>([]);
  const [chosen, setChosen] = useState<Story[]>([]);
  const [q, setQ] = useState("");
  const [testTo, setTestTo] = useState("");
  const [when, setWhen] = useState("");
  const [msg, setMsg] = useState<{ kind: "success" | "error" | "warning"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState<null | ((m: MediaItem) => void)>(null);
  const editor = useRef<EditorHandle>(null);

  useEffect(() => {
    const h = setTimeout(async () => {
      const r = await api<{ items: Story[] }>("/api/journal/articles/list", { status: "published", q: q || undefined });
      if (r.ok) setStories(r.data.items);
    }, 200);
    return () => clearTimeout(h);
  }, [q]);
  useEffect(() => {
    // Show titles for stories already chosen in a saved draft.
    if (!initial.articleIds.length) return;
    void api<{ items: Story[] }>("/api/journal/articles/list", { status: "published" }).then((r) => {
      if (r.ok) setChosen(initial.articleIds.flatMap((id) => r.data.items.find((s) => s.id === id) ?? []));
    });
  }, [initial.articleIds]);

  async function save(): Promise<string | null> {
    setBusy(true);
    const intro = (await editor.current?.save()) ?? d.intro;
    const r = await api<{ id: string }>("/api/journal/campaigns", { op: "save", id: d.id, subject: d.subject, preheader: d.preheader, lang: d.lang, intro, articleIds: chosen.map((s) => s.id) });
    setBusy(false);
    if (!r.ok) { setMsg({ kind: "error", text: r.data.messages?.join(" ") ?? r.data.message ?? t({ km: "រក្សាទុកមិនបានទេ។", en: "Could not save." }) }); return null; }
    setD((x) => ({ ...x, id: r.data.id, intro }));
    return r.data.id;
  }

  async function run(op: "test" | "schedule" | "send") {
    const id = await save();
    if (!id) return;
    if (op === "send" && !window.confirm(t({ km: "ផ្ញើទៅអ្នកជាវ {n} នាក់ឥឡូវនេះ? មិនអាចដកវិញបានទេ។", en: "Send to {n} subscribers now? This cannot be undone." }, { n: activeSubscribers }))) return;
    setBusy(true);
    const body = op === "test" ? { op, id, to: testTo } : op === "schedule" ? { op, id, when: when ? new Date(when).toISOString() : "" } : { op, id };
    const r = await api<{ recipients?: number; sent?: number; done?: boolean; delivered?: boolean }>("/api/journal/campaigns", body);
    setBusy(false);
    if (!r.ok) {
      setMsg({ kind: "error", text: r.data.error === "invalid_email" ? t({ km: "អាសយដ្ឋានអ៊ីមែលមិនត្រឹមត្រូវ។", en: "That email address is not valid." })
        : r.data.error === "invalid_schedule" || r.data.error === "invalid_body" && op === "schedule" ? t({ km: "សូមជ្រើសពេលនៅថ្ងៃអនាគត។", en: "Choose a time in the future." })
        : r.data.error === "email_not_configured" ? t({ km: "ត្រូវកំណត់ Brevo ជាមុនសិន។", en: "Set up Brevo first." })
        : t({ km: "មិនបានសម្រេច។", en: "That did not work." }) });
      return;
    }
    if (op === "test") setMsg({ kind: "success", text: r.data.delivered ? t({ km: "បានផ្ញើច្បាប់សាកល្បង។", en: "Test sent." }) : t({ km: "ច្បាប់សាកល្បងត្រូវបានសរសេរក្នុងកំណត់ហេតុម៉ាស៊ីនមេ (គ្មាន Brevo)។", en: "Test written to the server log (no Brevo yet)." }) });
    else onClose();
  }

  const add = (s: Story) => { if (!chosen.some((c) => c.id === s.id) && chosen.length < 12) setChosen([...chosen, s]); };
  const pickImage = useCallback(() => new Promise<MediaItem | null>((resolve) => setPicker(() => resolve)), []);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onClose} className="text-sm font-semibold text-obsidian/60 hover:text-forest">← {t({ km: "ព្រឹត្តិប័ត្រ", en: "Newsletter" })}</button>
        <div className="ml-auto flex gap-2"><Btn kind="primary" disabled={busy || !d.subject.trim()} onClick={() => void save().then((id) => id && setMsg({ kind: "success", text: t({ km: "បានរក្សាទុក។", en: "Saved." }) }))}>{t({ km: "រក្សាទុក", en: "Save" })}</Btn></div>
      </div>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Field label={t({ km: "ប្រធានបទអ៊ីមែល", en: "Email subject" })} count={[d.subject.length, 150]}><Input value={d.subject} onChange={(e) => setD({ ...d, subject: e.target.value })} maxLength={150} /></Field>
          <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
            <Field label={t({ km: "អត្ថបទមើលជាមុន", en: "Preview text" })} hint={t({ km: "បង្ហាញក្បែរប្រធានបទ ក្នុងប្រអប់សំបុត្រ។", en: "Shown next to the subject in inboxes." })}><Input value={d.preheader} onChange={(e) => setD({ ...d, preheader: e.target.value })} maxLength={200} /></Field>
            <Field label={t({ km: "ភាសា", en: "Language" })}><Select value={d.lang} onChange={(e) => setD({ ...d, lang: e.target.value as "km" | "en" })}><option value="km">ខ្មែរ</option><option value="en">English</option></Select></Field>
          </div>
          <p className="text-xs font-bold text-obsidian/80">{t({ km: "សេចក្តីផ្តើម", en: "Introduction" })}</p>
          <EditorField ref={editor} initial={d.intro} onChange={() => undefined} pickImage={pickImage} placeholder={t({ km: "សរសេរពាក្យពីរបីឃ្លាសម្រាប់អ្នកអាន…", en: "A few words to readers…" })} />
          <Panel title={t({ km: "អត្ថបទក្នុងព្រឹត្តិប័ត្រ ({n})", en: "Stories in this newsletter ({n})" }, { n: chosen.length })}>
            <ol className="mb-4 flex flex-col gap-2">
              {chosen.map((s, i) => (
                <li key={s.id} className="flex items-center gap-2 rounded-xl bg-ivory/70 p-2 text-sm">
                  <span className="w-5 text-center font-bold text-bronze">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">{s.title}</span>
                  <Btn kind="ghost" disabled={i === 0} onClick={() => { const n = [...chosen]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setChosen(n); }}>↑</Btn>
                  <Btn kind="ghost" onClick={() => setChosen(chosen.filter((x) => x.id !== s.id))}>✕</Btn>
                </li>
              ))}
            </ol>
            <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t({ km: "ស្វែងរកអត្ថបទដែលបានផ្សាយ", en: "Search published stories" })} />
            <ul className="mt-2 max-h-64 overflow-y-auto">
              {stories.filter((s) => !chosen.some((c) => c.id === s.id)).map((s) => (
                <li key={s.id}><button type="button" onClick={() => add(s)} className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-ivory">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {s.thumb ? <img src={s.thumb} alt="" className="h-8 w-12 rounded object-cover" /> : <span className="h-8 w-12 rounded bg-stone/60" />}
                  <span className="truncate">{s.title}</span><span className="ml-auto text-forest">+</span>
                </button></li>
              ))}
            </ul>
          </Panel>
        </div>
        <aside className="flex flex-col gap-4">
          <Panel title={t({ km: "ផ្ញើសាកល្បង", en: "Send a test" })}>
            <div className="flex flex-col gap-2">
              <Input type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="you@example.com" aria-label={t({ km: "អាសយដ្ឋានអ៊ីមែល", en: "Email address" })} />
              <Btn disabled={busy || !d.subject.trim() || !testTo} onClick={() => void run("test")}>{t({ km: "ផ្ញើសាកល្បង", en: "Send test" })}</Btn>
            </div>
          </Panel>
          <Panel title={t({ km: "កំណត់ពេលផ្ញើ", en: "Schedule" })}>
            <div className="flex flex-col gap-2">
              <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} aria-label={t({ km: "ពេល", en: "Time" })} />
              <Btn disabled={busy || !d.subject.trim() || !when || !chosen.length} onClick={() => void run("schedule")}>{t({ km: "កំណត់ពេល", en: "Schedule" })}</Btn>
            </div>
          </Panel>
          <Panel title={t({ km: "ផ្ញើឥឡូវ", en: "Send now" })}>
            <p className="mb-3 text-xs text-obsidian/60">{t({ km: "ទៅអ្នកជាវសកម្ម {n} នាក់។", en: "To {n} active subscribers." }, { n: activeSubscribers })}{!emailReady && ` ${t({ km: "(គ្មាន Brevo៖ សរសេរក្នុងកំណត់ហេតុ)", en: "(No Brevo: written to the log)" })}`}</p>
            <Btn kind="bronze" disabled={busy || !d.subject.trim() || !chosen.length || !activeSubscribers} onClick={() => void run("send")}>{t({ km: "ផ្ញើឥឡូវ", en: "Send now" })}</Btn>
          </Panel>
        </aside>
      </div>
      <MediaPicker open={Boolean(picker)} onClose={() => setPicker(null)} onPick={(m) => { picker?.(m); setPicker(null); }} />
    </div>
  );
}

function Subscribers() {
  const t = useT();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [data, setData] = useState<{ items: { id: string; email: string; status: string; subscribed_at: string }[]; total: number } | null>(null);
  const load = useCallback(async () => {
    const r = await api<{ items: { id: string; email: string; status: string; subscribed_at: string }[]; total: number }>("/api/journal/subscribers", { op: "list", q: q || undefined, status: status || undefined });
    if (r.ok) setData(r.data);
  }, [q, status]);
  useEffect(() => { const h = setTimeout(load, 200); return () => clearTimeout(h); }, [load]);
  const label: Record<string, Pair> = { active: { km: "សកម្ម", en: "Active" }, pending: { km: "រង់ចាំ", en: "Pending" }, unsubscribed: { km: "ឈប់ជាវ", en: "Unsubscribed" } };
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-2 sm:grid-cols-[1fr_180px]">
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t({ km: "ស្វែងរកអ៊ីមែល", en: "Search emails" })} />
        <Select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{t({ km: "ទាំងអស់", en: "All" })}</option>
          {Object.entries(label).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
        </Select>
      </div>
      <div className="overflow-hidden rounded-2xl bg-white shadow-e1 ring-1 ring-stone/60">
        <ul className="divide-y divide-stone/60 text-sm">
          {data?.items.map((s) => (
            <li key={s.id} className="flex items-center gap-3 px-4 py-2.5">
              <span className="min-w-0 flex-1 truncate">{s.email}</span>
              <span className="text-xs text-obsidian/50">{t(label[s.status])} · {timeAgo(s.subscribed_at, t.lang)}</span>
              <Btn kind="ghost" onClick={async () => {
                if (!window.confirm(t({ km: "លុបអ្នកជាវនេះជាអចិន្ត្រៃយ៍?", en: "Erase this subscriber completely?" }))) return;
                await api("/api/journal/subscribers", { op: "erase", id: s.id }); void load();
              }}>{t({ km: "លុប", en: "Erase" })}</Btn>
            </li>
          ))}
        </ul>
        {data && !data.items.length && <p className="p-8 text-center text-sm text-obsidian/50">{t({ km: "មិនទាន់មានអ្នកជាវទេ។", en: "No subscribers yet." })}</p>}
      </div>
    </div>
  );
}

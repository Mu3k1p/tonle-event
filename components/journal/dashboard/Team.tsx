"use client";

import { useCallback, useEffect, useState } from "react";
import { useT, type Pair } from "@/lib/journal/dash-i18n";
import { api, Btn, Field, Input, Notice, PageTitle, Panel, Select } from "./ui";

type Member = { user_id: string; role: string; isMe: boolean; user: { first_name: string; last_name: string | null; username: string | null; telegram_id: number } | null };
const ROLES: Record<string, Pair> = {
  admin: { km: "អ្នកគ្រប់គ្រង", en: "Admin" }, editor: { km: "អ្នកនិពន្ធនាយក", en: "Editor" },
  author: { km: "អ្នកនិពន្ធ", en: "Author" }, analyst: { km: "អ្នកវិភាគ", en: "Analyst" }
};
const ROLE_HELP: Record<string, Pair> = {
  admin: { km: "គ្រប់យ៉ាង រួមទាំងក្រុមការងារ និងការកំណត់", en: "Everything, including team and settings" },
  editor: { km: "សរសេរ កែ និងផ្សាយអត្ថបទទាំងអស់", en: "Write, edit and publish every article" },
  author: { km: "សរសេរអត្ថបទផ្ទាល់ខ្លួន ហើយដាក់ឱ្យត្រួតពិនិត្យ", en: "Write own articles and submit them for review" },
  analyst: { km: "មើលស្ថិតិប៉ុណ្ណោះ", en: "View statistics only" }
};

export function Team() {
  const t = useT();
  const [items, setItems] = useState<Member[]>([]);
  const [who, setWho] = useState("");
  const [role, setRole] = useState("author");
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const load = useCallback(async () => { const r = await api<{ items: Member[] }>("/api/journal/staff", { op: "list" }); if (r.ok) setItems(r.data.items); }, []);
  useEffect(() => { void load(); }, [load]);
  const fail = (d: { message?: string }) => setMsg({ kind: "error", text: d.message ?? t({ km: "មិនបានសម្រេច។", en: "That did not work." }) });

  return (
    <div>
      <PageTitle title={t({ km: "ក្រុមការងារ", en: "Team" })} lead={t({ km: "អ្នកដែលអាចចូលផ្ទាំងគ្រប់គ្រងទស្សនាវដ្តី។", en: "People who can sign in to the Journal dashboard." })} />
      {msg && <div className="mb-4"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="overflow-hidden rounded-2xl bg-white shadow-e1 ring-1 ring-stone/60">
          <ul className="divide-y divide-stone/60">
            {items.map((m) => (
              <li key={m.user_id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-forest text-sm font-bold text-ivory">{m.user?.first_name?.slice(0, 1) ?? "?"}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-obsidian">{[m.user?.first_name, m.user?.last_name].filter(Boolean).join(" ")} {m.isMe && <span className="text-xs text-bronze">({t({ km: "អ្នក", en: "you" })})</span>}</span>
                  <span className="text-xs text-obsidian/50">{m.user?.username ? `@${m.user.username}` : `Telegram ${m.user?.telegram_id ?? ""}`}</span>
                </span>
                <Select value={m.role} className="!w-40" aria-label={t({ km: "តួនាទី", en: "Role" })} onChange={async (e) => {
                  const r = await api("/api/journal/staff", { op: "role", userId: m.user_id, role: e.target.value });
                  if (r.ok) { setMsg(null); void load(); } else fail(r.data);
                }}>
                  {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
                </Select>
                <Btn kind="danger" onClick={async () => {
                  if (!window.confirm(t({ km: "ដកសិទ្ធិចូលពីអ្នកនេះ?", en: "Remove this person's access?" }))) return;
                  const r = await api("/api/journal/staff", { op: "remove", userId: m.user_id });
                  if (r.ok) void load(); else fail(r.data);
                }}>{t({ km: "ដកចេញ", en: "Remove" })}</Btn>
              </li>
            ))}
          </ul>
        </div>
        <Panel title={t({ km: "បន្ថែមមនុស្ស", en: "Add someone" })} className="self-start">
          <div className="flex flex-col gap-3">
            <Field label={t({ km: "ឈ្មោះអ្នកប្រើ Telegram ឬលេខ ID", en: "Telegram @username or id" })}
              hint={t({ km: "ពួកគេត្រូវបើកទំព័រចូលម្តងជាមុនសិន។", en: "They must open the sign-in page once first." })}>
              <Input value={who} onChange={(e) => setWho(e.target.value)} placeholder="@username" />
            </Field>
            <Field label={t({ km: "តួនាទី", en: "Role" })} hint={t(ROLE_HELP[role])}>
              <Select value={role} onChange={(e) => setRole(e.target.value)}>
                {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
              </Select>
            </Field>
            <Btn kind="primary" disabled={who.trim().length < 2} onClick={async () => {
              const r = await api("/api/journal/staff", { op: "add", who, role });
              if (r.ok) { setWho(""); setMsg({ kind: "success", text: t({ km: "បានបន្ថែម។", en: "Added." }) }); void load(); } else fail(r.data);
            }}>{t({ km: "បន្ថែម", en: "Add" })}</Btn>
          </div>
        </Panel>
      </div>
    </div>
  );
}

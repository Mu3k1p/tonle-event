"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/journal/dash-i18n";
import { api, Btn, Field, Input, Notice, PageTitle, Panel, Textarea, Toggle } from "./ui";

type S = Record<string, string | number | boolean | null>;
const KEYS = [
  ["publicationDescription", "publication_description"], ["brandSiteUrl", "brand_site_url"], ["contactEmail", "contact_email"],
  ["instagramUrl", "instagram_url"], ["facebookUrl", "facebook_url"], ["linkedinUrl", "linkedin_url"], ["youtubeUrl", "youtube_url"],
  ["tiktokUrl", "tiktok_url"], ["logoId", "logo_id"], ["defaultSocialImageId", "default_social_image_id"],
  ["trashRetentionDays", "trash_retention_days"], ["newsletterEnabled", "newsletter_enabled"]
] as const;

export function Settings() {
  const t = useT();
  const [s, setS] = useState<S | null>(null);
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  useEffect(() => {
    void api<{ settings: S }>("/api/journal/settings", { op: "get" }).then((r) => {
      if (r.ok) setS(Object.fromEntries(KEYS.map(([k, col]) => [k, r.data.settings?.[col] ?? (k === "trashRetentionDays" ? 30 : k === "newsletterEnabled" ? true : k.endsWith("Id") ? null : "")])));
    });
  }, []);
  if (!s) return <p className="text-sm text-obsidian/50">…</p>;
  const str = (k: string) => String(s[k] ?? "");
  const set = (k: string, v: S[string]) => setS({ ...s, [k]: v });

  async function save() {
    const r = await api("/api/journal/settings", { op: "save", ...s });
    if (r.ok) setMsg({ kind: "success", text: t({ km: "បានរក្សាទុក។", en: "Saved." }) });
    else setMsg({ kind: "error", text: (r.data as { issues?: { path: string; message: string }[] }).issues?.map((i) => `${i.path}: ${i.message}`).join(" · ") ?? t({ km: "រក្សាទុកមិនបានទេ។", en: "Could not save." }) });
  }

  const url = (k: string, label: string) => <Field label={label}><Input value={str(k)} onChange={(e) => set(k, e.target.value)} placeholder="https://" /></Field>;
  return (
    <div>
      <PageTitle title={t({ km: "ការកំណត់", en: "Settings" })} actions={<Btn kind="primary" onClick={() => void save()}>{t({ km: "រក្សាទុក", en: "Save" })}</Btn>} />
      {msg && <div className="mb-4"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title={t({ km: "ទស្សនាវដ្តី", en: "Publication" })}>
          <div className="flex flex-col gap-3">
            <Field label={t({ km: "ការពិពណ៌នា", en: "Description" })} hint={t({ km: "បង្ហាញក្នុងបាតទំព័រ និង RSS។", en: "Shown in the footer and the RSS feed." })} count={[str("publicationDescription").length, 300]}>
              <Textarea rows={3} value={str("publicationDescription")} onChange={(e) => set("publicationDescription", e.target.value)} maxLength={300} />
            </Field>
            {url("brandSiteUrl", t({ km: "គេហទំព័រ TONLE", en: "TONLE website" }))}
            <Field label={t({ km: "អ៊ីមែលទំនាក់ទំនង", en: "Contact email" })}><Input type="email" value={str("contactEmail")} onChange={(e) => set("contactEmail", e.target.value)} /></Field>
          </div>
        </Panel>
        <Panel title={t({ km: "បណ្តាញសង្គម", en: "Social links" })}>
          <div className="flex flex-col gap-3">
            {url("instagramUrl", "Instagram")}{url("facebookUrl", "Facebook")}{url("linkedinUrl", "LinkedIn")}{url("youtubeUrl", "YouTube")}{url("tiktokUrl", "TikTok")}
          </div>
        </Panel>
        <Panel title={t({ km: "ផ្សេងៗ", en: "Other" })}>
          <div className="flex flex-col gap-3">
            <Field label={t({ km: "ទុកអត្ថបទក្នុងធុងសំរាម (ថ្ងៃ)", en: "Keep articles in Trash (days)" })} hint={t({ km: "បន្ទាប់ពីនេះ វានឹងត្រូវលុបដោយស្វ័យប្រវត្តិ។", en: "After this they are deleted automatically." })}>
              <Input type="number" min={1} max={365} value={Number(s.trashRetentionDays)} onChange={(e) => set("trashRetentionDays", Number(e.target.value) || 30)} />
            </Field>
            <Toggle checked={Boolean(s.newsletterEnabled)} onChange={(v) => set("newsletterEnabled", v)} label={t({ km: "បង្ហាញប្រអប់ជាវព្រឹត្តិប័ត្រ", en: "Show the newsletter sign-up" })} />
          </div>
        </Panel>
      </div>
    </div>
  );
}

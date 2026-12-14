import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignIn } from "@/components/journal/auth/SignIn";
import { journalConfig } from "@/lib/journal/config";
import { getJournalLang, jt } from "@/lib/journal/i18n";
import { getJournalSession } from "@/lib/journal/session";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function JournalLogin() {
  if (await getJournalSession()) redirect("/journal/dashboard");
  const lang = await getJournalLang();
  const cfg = journalConfig();
  const keys = ["noBot", "devTitle", "devStep", "devName", "devContinue", "notStaff", "failed", "working"] as const;
  const labels = Object.fromEntries(keys.map((k) => [k, jt(lang, `login.${k}`)])) as Record<(typeof keys)[number], string>;
  return (
    <section className="mx-auto flex w-full max-w-md flex-col gap-4 py-8">
      <h1 className="text-3xl font-bold text-obsidian">{jt(lang, "login.title")}</h1>
      <p className="text-obsidian/70">{jt(lang, "login.lead")}</p>
      <SignIn botUsername={cfg.botUsername} devLoginEnabled={cfg.devLoginEnabled} labels={labels} />
    </section>
  );
}

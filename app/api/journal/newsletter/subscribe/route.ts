import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { journalDb } from "@/lib/journal/db";
import { sendEmail } from "@/lib/journal/email";
import { confirmationEmail, normalizeEmail } from "@/lib/journal/newsletter";
import { clientIp, ipHash } from "@/lib/journal/request";
import { siteUrl } from "@/lib/journal/seo";

export const runtime = "nodejs";

const Body = z.object({
  email: z.string().max(320),
  lang: z.enum(["km", "en"]).default("km"),
  company: z.string().max(200).optional() // hidden field; people leave it empty, bots fill it
});

// Every valid request gets the same answer, so nobody can learn who is subscribed.
export async function POST(req: Request) {
  const ok = NextResponse.json({ ok: true });
  if (!checkRateLimit(clientIp(req), { name: "journal:subscribe", limit: 5, windowMs: 10 * 60_000 }).ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  if (parsed.data.company) return ok;
  const email = normalizeEmail(parsed.data.email);
  if (!email) return NextResponse.json({ error: "invalid_email" }, { status: 400 });

  const ws = process.env.JOURNAL_WORKSPACE_ID!;
  const settings = (await journalDb().from("settings").select("newsletter_enabled").eq("workspace_id", ws).maybeSingle()).data;
  if (settings && !settings.newsletter_enabled) return NextResponse.json({ error: "closed" }, { status: 403 });

  const { data, error } = await journalDb().rpc("subscribe", { p_workspace: ws, p_email: email, p_ip_hash: ipHash(req) });
  if (error) return NextResponse.json({ error: "server_error" }, { status: 500 });
  const row = (data as { token: string; send_confirmation: boolean }[])[0];
  if (row?.send_confirmation) {
    const m = confirmationEmail(parsed.data.lang, `${siteUrl()}/journal/newsletter/confirm?token=${row.token}`);
    try {
      await sendEmail({ to: email, ...m });
    } catch (e) {
      console.error("[journal] confirmation email failed", e);
      return NextResponse.json({ error: "email_failed" }, { status: 502 });
    }
  }
  return ok;
}

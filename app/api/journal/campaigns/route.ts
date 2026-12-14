import { NextResponse } from "next/server";
import { z } from "zod";
import { buildCampaignEmail, campaignArticles, processCampaign } from "@/lib/journal/campaign-send";
import { journalDb } from "@/lib/journal/db";
import { emailConfigured, sendEmail } from "@/lib/journal/email";
import { normalizeEmail } from "@/lib/journal/newsletter";
import { sanitizeContent, validateContent } from "@/lib/journal/render";
import { check, staffRoute } from "@/lib/journal/route";
import { checkRateLimit } from "@/lib/security/rateLimit";

export const runtime = "nodejs";
export const maxDuration = 60;

const uuid = z.string().uuid();
const Body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("list") }),
  z.object({ op: z.literal("get"), id: uuid }),
  z.object({
    op: z.literal("save"), id: uuid.optional(), subject: z.string().trim().min(1).max(150), preheader: z.string().trim().max(200).default(""),
    lang: z.enum(["km", "en"]).default("km"), intro: z.record(z.unknown()).default({}), articleIds: z.array(uuid).max(12).default([])
  }),
  z.object({ op: z.literal("delete"), id: uuid }),
  z.object({ op: z.literal("test"), id: uuid, to: z.string().max(320) }),
  z.object({ op: z.literal("schedule"), id: uuid, when: z.string().datetime({ offset: true }) }),
  z.object({ op: z.literal("unschedule"), id: uuid }),
  z.object({ op: z.literal("send"), id: uuid })
]);

type Row = { id: string; workspace_id: string; subject: string; preheader: string; body: Record<string, unknown>; status: string; scheduled_for: string | null; sent_at: string | null; created_at: string; updated_at: string };

export const POST = staffRoute(["editor"], Body, async (b, s) => {
  const db = journalDb();
  const ws = s.workspaceId;
  const load = async (id: string) => {
    const c = check(await db.from("campaigns").select("*").eq("id", id).eq("workspace_id", ws).maybeSingle()) as Row | null;
    if (!c) throw new Error("not_found: campaign");
    return c;
  };
  const editable = (c: Row) => { if (!["draft", "scheduled"].includes(c.status)) throw new Error(`invalid_transition: this newsletter is already ${c.status}`); };
  const log = (verb: string, c: { id: string; subject: string }) =>
    db.from("activity_log").insert({ workspace_id: ws, actor_user_id: s.userId, verb, target_type: "campaign", target_id: c.id, target_label: c.subject });

  switch (b.op) {
    case "list": {
      const rows = check(await db.from("campaigns").select("id, subject, status, scheduled_for, sent_at, updated_at, deliveries(sent_at, clicked_at, error)")
        .eq("workspace_id", ws).order("updated_at", { ascending: false }).limit(100)) as unknown as (Row & { deliveries: { sent_at: string | null; clicked_at: string | null; error: string }[] })[];
      const { count: active } = await db.from("subscribers").select("id", { count: "exact", head: true }).eq("workspace_id", ws).eq("status", "active");
      return {
        activeSubscribers: active ?? 0, emailReady: emailConfigured(),
        items: rows.map(({ deliveries: d, ...c }) => ({
          ...c, recipients: d.length, sent: d.filter((x) => x.sent_at && !x.error).length,
          failed: d.filter((x) => x.error).length, clicked: d.filter((x) => x.clicked_at).length
        }))
      };
    }
    case "get": return { campaign: await load(b.id) };
    case "save": {
      const problems = validateContent(b.intro);
      if (problems.length) return NextResponse.json({ error: "invalid_content", messages: problems }, { status: 400 });
      const row = { subject: b.subject, preheader: b.preheader, body: { intro: sanitizeContent(b.intro), articleIds: b.articleIds, lang: b.lang } };
      let id = b.id;
      if (id) { editable(await load(id)); check(await db.from("campaigns").update(row).eq("id", id)); }
      else id = (check(await db.from("campaigns").insert({ ...row, workspace_id: ws, created_by: s.userId }).select("id").single()) as { id: string }).id;
      check(await db.from("campaign_articles").delete().eq("campaign_id", id));
      if (b.articleIds.length) {
        const own = check(await db.from("articles").select("id").eq("workspace_id", ws).in("id", b.articleIds)) as { id: string }[];
        if (own.length) check(await db.from("campaign_articles").insert(own.map((a) => ({ workspace_id: ws, campaign_id: id, article_id: a.id }))));
      }
      return { id };
    }
    case "delete": {
      const c = await load(b.id);
      editable(c);
      check(await db.from("campaigns").delete().eq("id", c.id));
      return { ok: true };
    }
    case "test": {
      if (!checkRateLimit(s.userId, { name: "journal:test-email", limit: 10, windowMs: 10 * 60_000 }).ok) {
        return NextResponse.json({ error: "rate_limited" }, { status: 429 });
      }
      const to = normalizeEmail(b.to);
      if (!to) return NextResponse.json({ error: "invalid_email" }, { status: 400 });
      const c = await load(b.id);
      const body = c.body as { articleIds?: string[] };
      const m = buildCampaignEmail(c as never, await campaignArticles(ws, body.articleIds ?? []), "00000000-0000-0000-0000-000000000000");
      await sendEmail({ to, subject: `[TEST] ${c.subject}`, html: m.html, text: m.text });
      return { ok: true, delivered: emailConfigured() };
    }
    case "schedule": {
      const c = await load(b.id);
      editable(c);
      if (new Date(b.when).getTime() <= Date.now()) return NextResponse.json({ error: "invalid_schedule" }, { status: 422 });
      check(await db.from("campaigns").update({ status: "scheduled", scheduled_for: b.when }).eq("id", c.id));
      await log("campaign.scheduled", c);
      return { ok: true };
    }
    case "unschedule": {
      const c = await load(b.id);
      if (c.status !== "scheduled") throw new Error("invalid_transition: this newsletter is not scheduled");
      check(await db.from("campaigns").update({ status: "draft", scheduled_for: null }).eq("id", c.id));
      return { ok: true };
    }
    case "send": {
      const c = await load(b.id);
      editable(c);
      if (!emailConfigured() && process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview") {
        return NextResponse.json({ error: "email_not_configured" }, { status: 503 });
      }
      const recipients = check(await db.rpc("start_campaign", { p_campaign: c.id })) as number;
      await log("campaign.sent", c);
      const progress = await processCampaign(c.id);
      return { recipients, ...progress };
    }
  }
});

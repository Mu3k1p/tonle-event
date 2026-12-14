import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { processCampaign } from "@/lib/journal/campaign-send";
import { journalDb } from "@/lib/journal/db";

export const runtime = "nodejs";
export const maxDuration = 60;

// Called by a scheduler (Vercel Cron sends "Authorization: Bearer $CRON_SECRET").
// Starts scheduled newsletters that are due and continues any still sending.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== want.length || !timingSafeEqual(given, want)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { data, error } = await journalDb().rpc("due_campaigns");
  if (error) return NextResponse.json({ error: "server_error" }, { status: 500 });
  const results = [];
  const stopAt = Date.now() + 45_000;
  let budget = 150;
  for (const id of (data ?? []) as string[]) {
    const seconds = Math.floor((stopAt - Date.now()) / 1000);
    if (budget <= 0 || seconds < 5) break;
    // One newsletter failing (for example a "Send now" racing this run) must not stop the others.
    try {
      const r = await processCampaign(id, budget, seconds);
      budget -= r.sent + r.failed;
      results.push({ id, ...r });
    } catch (e) {
      console.error("[journal] cron newsletter", id, e);
      results.push({ id, error: String((e as Error).message ?? e).slice(0, 200) });
    }
  }
  return NextResponse.json({ ok: true, results });
}

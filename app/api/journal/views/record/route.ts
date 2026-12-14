import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { clientIp } from "@/lib/journal/request";
import { deviceFrom, isBot, referrerDomain, visitorHash } from "@/lib/journal/views";
import { readSessionToken } from "@/lib/journal/session-token";
import { SESSION_COOKIE } from "@/lib/journal/session";
import { journalConfig } from "@/lib/journal/config";

export const runtime = "nodejs";

const Body = z.object({ articleId: z.string().uuid(), referrer: z.string().max(2000).default("") });

// Counted at most once per reader per article every 30 minutes (inside journal.record_view),
// and only for public articles. Always answers 204 so the page never waits on it.
export async function POST(req: Request) {
  const done = new NextResponse(null, { status: 204 });
  const ua = req.headers.get("user-agent") ?? "";
  const ip = clientIp(req);
  // Staff checking their own pages are not readers.
  const staff = (await cookies()).get(SESSION_COOKIE)?.value ?? "";
  if (staff && process.env.JOURNAL_SESSION_SECRET && readSessionToken(staff, journalConfig().sessionSecret)) return done;
  if (isBot(ua) || !checkRateLimit(ip, { name: "journal:views", limit: 60, windowMs: 60_000 }).ok) return done;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return done;
  const secret = process.env.JOURNAL_SESSION_SECRET ?? "";
  const host = new URL(req.url).hostname;
  await supabaseService().schema("journal").rpc("record_view", {
    p_article: parsed.data.articleId,
    p_visitor: visitorHash(ip, ua, secret),
    p_referrer: referrerDomain(parsed.data.referrer, host),
    p_device: deviceFrom(ua)
  });
  return done;
}

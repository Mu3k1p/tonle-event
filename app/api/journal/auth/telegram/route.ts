import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyInitData, type TelegramUser } from "@/lib/telegram/initData";
import { timingSafeEqual } from "node:crypto";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { journalConfig } from "@/lib/journal/config";
import { verifyLoginWidget } from "@/lib/telegram/loginWidget";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/journal/session";
import { startSession } from "@/lib/journal/sign-in";
import { clientIp, ipHash } from "@/lib/journal/request";

// Staff sign-in. Three ways in, all ending in the same check against journal.staff:
//  - widget:   Telegram Login Widget on the web dashboard
//  - initData: opened inside the Telegram Mini App (same check as the main site)
//  - dev:      developer sign-in with DEV_SECRET, only off production. The secret is checked
//              here; the main site's unsigned dev cookies are not trusted.

export const runtime = "nodejs";

const LIMIT = { name: "journal:signin", limit: 10, windowMs: 60_000 };

const Body = z.union([
  z.object({ widget: z.record(z.string().max(512)).refine((w) => Object.keys(w).length <= 12) }),
  z.object({ initData: z.string().min(1).max(4096) }),
  z.object({ dev: z.object({
    secret: z.string().min(1).max(200),
    telegramId: z.coerce.number().int().positive(),
    firstName: z.string().trim().min(1).max(80)
  }) })
]);

export async function POST(req: Request) {
  if (!checkRateLimit(clientIp(req), LIMIT).ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });

  const cfg = journalConfig();
  let tg: TelegramUser | null = null;
  const body = parsed.data;
  if ("widget" in body) {
    tg = verifyLoginWidget(body.widget, cfg.botToken);
  } else if ("initData" in body) {
    tg = cfg.botToken ? verifyInitData(body.initData, cfg.botToken) : null;
  } else if (cfg.devLoginEnabled) {
    const given = Buffer.from(body.dev.secret);
    const want = Buffer.from(process.env.DEV_SECRET ?? "");
    if (want.length && given.length === want.length && timingSafeEqual(given, want)) {
      tg = { id: body.dev.telegramId, firstName: body.dev.firstName };
    }
  }
  if (!tg) return NextResponse.json({ error: "invalid_login" }, { status: 401 });

  const result = await startSession(tg, ipHash(req));
  if (!result.ok) return NextResponse.json({ error: "not_staff" }, { status: 403 });

  const res = NextResponse.json({ ok: true, role: result.role });
  res.cookies.set(SESSION_COOKIE, result.token, sessionCookieOptions());
  return res;
}

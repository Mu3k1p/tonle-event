import { NextResponse } from "next/server";
import { z } from "zod";
import { cookies } from "next/headers";
import { timingSafeEqual } from "node:crypto";

// Browser auth for devs. Only works when DEV_SECRET is set on the
// server AND we are not in Vercel production. Sets two httpOnly cookies
// that lib/workspaces/session.ts trusts in lieu of Telegram initData.

export const runtime = "nodejs";

const Body = z.object({
  secret: z.string().min(1),
  telegramId: z.coerce.number().int().positive(),
  firstName: z.string().trim().min(1).max(80)
});

const THIRTY_DAYS = 60 * 60 * 24 * 30;

function devDisabled(): boolean {
  return process.env.VERCEL_ENV === "production" || !process.env.DEV_SECRET;
}

function constantTimeEquals(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

export async function POST(req: Request) {
  if (devDisabled()) {
    return NextResponse.json({ error: "dev_disabled" }, { status: 404 });
  }

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  if (!constantTimeEquals(parsed.data.secret, process.env.DEV_SECRET as string)) {
    return NextResponse.json({ error: "bad_secret" }, { status: 401 });
  }

  const store = await cookies();
  const opts = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: true,
    path: "/",
    maxAge: THIRTY_DAYS
  };
  store.set("tonle_dev_id", String(parsed.data.telegramId), opts);
  store.set("tonle_dev_name", parsed.data.firstName, opts);

  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const store = await cookies();
  store.set("tonle_dev_id", "", { path: "/", maxAge: 0 });
  store.set("tonle_dev_name", "", { path: "/", maxAge: 0 });
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { journalDb } from "@/lib/journal/db";

export const runtime = "nodejs";

// Confirmation happens on a button press (POST), never just by opening the link,
// so email scanners that follow links cannot subscribe anyone.
export async function POST(req: Request) {
  const parsed = z.object({ token: z.string().uuid() }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  const { data, error } = await journalDb().rpc("confirm_subscription", { p_token: parsed.data.token });
  if (error) return NextResponse.json({ error: "server_error" }, { status: 500 });
  return NextResponse.json({ result: data }, { status: data === "not_found" ? 404 : 200 });
}

import { NextResponse } from "next/server";
import { journalDb } from "@/lib/journal/db";

export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Works for the page's button (JSON body) and for mail apps' one-click
// unsubscribe (RFC 8058: form POST, token in the address).
export async function POST(req: Request) {
  let token = new URL(req.url).searchParams.get("token") ?? "";
  if (!token && (req.headers.get("content-type") ?? "").includes("application/json")) {
    token = String(((await req.json().catch(() => ({}))) as { token?: string }).token ?? "");
  }
  if (!UUID.test(token)) return NextResponse.json({ error: "invalid_token" }, { status: 400 });
  const { data, error } = await journalDb().rpc("unsubscribe", { p_token: token });
  if (error) return NextResponse.json({ error: "server_error" }, { status: 500 });
  return NextResponse.json({ result: data }, { status: data === "not_found" ? 404 : 200 });
}

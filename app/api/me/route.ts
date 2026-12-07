import { NextResponse } from "next/server";
import { authenticate } from "@/lib/workspaces/session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let initData = "";
  try {
    const body = (await req.json()) as { initData?: string };
    initData = body.initData ?? "";
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  const user = await authenticate(initData);
  if (!user) {
    return NextResponse.json({ error: "invalid initData" }, { status: 401 });
  }

  return NextResponse.json({ user });
}

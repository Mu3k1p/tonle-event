import { NextResponse } from "next/server";
import { verifyInitData } from "@/lib/telegram/initData";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    return NextResponse.json(
      { error: "TELEGRAM_BOT_TOKEN not configured on the server" },
      { status: 503 }
    );
  }

  let initData: string;
  try {
    const body = (await req.json()) as { initData?: string };
    if (!body.initData) {
      return NextResponse.json({ error: "initData missing" }, { status: 400 });
    }
    initData = body.initData;
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  const user = verifyInitData(initData, token);
  if (!user) {
    return NextResponse.json({ error: "invalid initData" }, { status: 401 });
  }

  return NextResponse.json({ user });
}

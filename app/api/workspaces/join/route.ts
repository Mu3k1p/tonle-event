import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyInitData } from "@/lib/telegram/initData";
import { supabaseService } from "@/lib/supabase/server";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().min(1),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z2-9]{6}$/)
});

export async function POST(req: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    return NextResponse.json({ error: "server_misconfigured" }, { status: 503 });
  }

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_code" }, { status: 400 });
  }

  const tgUser = verifyInitData(parsed.data.initData, token);
  if (!tgUser) {
    return NextResponse.json({ error: "invalid_initData" }, { status: 401 });
  }

  const supabase = supabaseService();

  const { data: user, error: userErr } = await supabase
    .from("users")
    .upsert(
      {
        telegram_id: tgUser.id,
        first_name: tgUser.firstName,
        last_name: tgUser.lastName ?? null,
        username: tgUser.username ?? null
      },
      { onConflict: "telegram_id" }
    )
    .select("id")
    .single();

  if (userErr || !user) {
    return NextResponse.json(
      { error: "user_upsert_failed", detail: userErr?.message },
      { status: 500 }
    );
  }

  const { data: workspace, error: wsErr } = await supabase
    .from("workspaces")
    .select("id, name, kind, join_code")
    .eq("join_code", parsed.data.code)
    .maybeSingle();

  if (wsErr) {
    return NextResponse.json(
      { error: "workspace_lookup_failed", detail: wsErr.message },
      { status: 500 }
    );
  }
  if (!workspace) {
    return NextResponse.json({ error: "code_not_found" }, { status: 404 });
  }

  // Idempotent: if already a member, return the existing membership.
  const { data: existing } = await supabase
    .from("memberships")
    .select("id, role, status")
    .eq("workspace_id", workspace.id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (existing && existing.status === "revoked") {
    return NextResponse.json({ error: "membership_revoked" }, { status: 403 });
  }

  if (!existing) {
    const { error: memErr } = await supabase.from("memberships").insert({
      workspace_id: workspace.id,
      user_id: user.id,
      role: "attendee",
      status: "active"
    });
    if (memErr) {
      return NextResponse.json(
        { error: "membership_create_failed", detail: memErr.message },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({
    workspace: {
      id: workspace.id,
      name: workspace.name,
      kind: workspace.kind,
      join_code: workspace.join_code
    }
  });
}

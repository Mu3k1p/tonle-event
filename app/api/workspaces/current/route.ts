import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyInitData } from "@/lib/telegram/initData";
import { supabaseService } from "@/lib/supabase/server";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().min(1)
});

export async function POST(req: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    return NextResponse.json({ error: "server_misconfigured" }, { status: 503 });
  }

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const tgUser = verifyInitData(parsed.data.initData, token);
  if (!tgUser) {
    return NextResponse.json({ error: "invalid_initData" }, { status: 401 });
  }

  const supabase = supabaseService();

  const { data: user } = await supabase
    .from("users")
    .select("id")
    .eq("telegram_id", tgUser.id)
    .maybeSingle();

  // A verified Telegram user with no row yet simply has no workspace yet.
  if (!user) {
    return NextResponse.json({ workspace: null });
  }

  // Pick the most recently joined active membership. Phase 3 can add switching.
  const { data: membership, error: memErr } = await supabase
    .from("memberships")
    .select("role, joined_at, workspace:workspaces(id, name, kind, join_code)")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("joined_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (memErr) {
    return NextResponse.json(
      { error: "membership_lookup_failed", detail: memErr.message },
      { status: 500 }
    );
  }
  if (!membership || !membership.workspace) {
    return NextResponse.json({ workspace: null });
  }

  const workspace = Array.isArray(membership.workspace)
    ? membership.workspace[0]
    : membership.workspace;

  const { count } = await supabase
    .from("memberships")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspace.id)
    .eq("status", "active");

  return NextResponse.json({
    workspace: {
      id: workspace.id,
      name: workspace.name,
      kind: workspace.kind,
      join_code: workspace.join_code,
      role: membership.role,
      member_count: count ?? 1
    }
  });
}

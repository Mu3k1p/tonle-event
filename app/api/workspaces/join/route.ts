import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { authenticate } from "@/lib/workspaces/session";
import { checkRateLimit, LIMITS } from "@/lib/security/rateLimit";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().default(""),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z2-9]{6}$/)
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_code" }, { status: 400 });
  }

  const tgUser = await authenticate(parsed.data.initData);
  if (!tgUser) {
    return NextResponse.json({ error: "invalid_initData" }, { status: 401 });
  }

  const rl = checkRateLimit(String(tgUser.id), LIMITS.joinCode);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "too_many_requests" },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(rl.retryAfterMs / 1000)) }
      }
    );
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

  // Resolve role from the sponsor code first (per-sponsor identity),
  // then the invite code, then fall back to the legacy workspaces.join_code.
  const { data: sponsorRow } = await supabase
    .from("sponsors")
    .select("id, workspace_id")
    .eq("code", parsed.data.code)
    .maybeSingle();

  let workspaceId: string | null = sponsorRow?.workspace_id ?? null;
  let roleFromCode: string = sponsorRow ? "sponsor" : "attendee";
  let sponsorId: string | null = sponsorRow?.id ?? null;

  if (!workspaceId) {
    const { data: invite } = await supabase
      .from("invite_codes")
      .select("workspace_id, role")
      .eq("code", parsed.data.code)
      .maybeSingle();
    if (invite) {
      workspaceId = invite.workspace_id;
      roleFromCode = invite.role;
    }
  }
  if (!workspaceId) {
    const { data: ws } = await supabase
      .from("workspaces")
      .select("id")
      .eq("join_code", parsed.data.code)
      .maybeSingle();
    workspaceId = ws?.id ?? null;
  }
  if (!workspaceId) {
    return NextResponse.json({ error: "code_not_found" }, { status: 404 });
  }

  const { data: workspace, error: wsErr } = await supabase
    .from("workspaces")
    .select("id, name, kind, join_code")
    .eq("id", workspaceId)
    .maybeSingle();
  if (wsErr || !workspace) {
    return NextResponse.json(
      { error: "workspace_lookup_failed", detail: wsErr?.message },
      { status: 500 }
    );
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
      role: roleFromCode,
      status: "active",
      sponsor_id: sponsorId
    });
    if (memErr) {
      return NextResponse.json(
        { error: "membership_create_failed", detail: memErr.message },
        { status: 500 }
      );
    }
  } else if (sponsorId) {
    // Rejoining via a sponsor code: keep the membership pointed at the sponsor
    // that code belongs to (handles sponsor swap).
    await supabase
      .from("memberships")
      .update({ sponsor_id: sponsorId, role: "sponsor" })
      .eq("id", existing.id);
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

import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession, roleAllowed } from "@/lib/workspaces/session";
import { recordAudit } from "@/lib/security/audit";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().min(1),
  workspaceId: z.string().uuid().optional(),
  stopId: z.string().uuid().optional(),
  // Staff only: check in another member at the given (or current) stop.
  // Used when an attendee has no phone and the crew does it for them.
  targetUserId: z.string().uuid().optional(),
  idempotencyKey: z.string().min(1).max(80).optional()
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const supabase = supabaseService();
  const session = await resolveSession(
    parsed.data.initData,
    supabase,
    parsed.data.workspaceId
  );
  if (!session.ok) {
    return NextResponse.json({ error: session.error }, { status: session.status });
  }
  const { userId: callerId, workspaceId, role } = session.context;

  // Resolve the person being checked in. Default is the caller themselves.
  let userId = callerId;
  if (parsed.data.targetUserId && parsed.data.targetUserId !== callerId) {
    if (!roleAllowed(role, ["owner", "organizer", "stop_lead", "crew"])) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
    const { data: target } = await supabase
      .from("memberships")
      .select("user_id, status")
      .eq("workspace_id", workspaceId)
      .eq("user_id", parsed.data.targetUserId)
      .maybeSingle();
    if (!target || target.status === "revoked") {
      return NextResponse.json({ error: "not_a_member" }, { status: 404 });
    }
    userId = parsed.data.targetUserId;
  }

  // Idempotency: if we have seen this key for this user+workspace, return it.
  if (parsed.data.idempotencyKey) {
    const { data: prior } = await supabase
      .from("check_ins")
      .select("id, stop_id, checked_in_at")
      .eq("workspace_id", workspaceId)
      .eq("user_id", userId)
      .eq("idempotency_key", parsed.data.idempotencyKey)
      .maybeSingle();
    if (prior) {
      return NextResponse.json({ check_in: prior, replayed: true });
    }
  }

  let stopId = parsed.data.stopId ?? null;

  if (!stopId) {
    const { data: ws } = await supabase
      .from("workspaces")
      .select("current_stop_id, kind, name")
      .eq("id", workspaceId)
      .maybeSingle();

    stopId = ws?.current_stop_id ?? null;

    // Simple events get an implicit stop on first check-in so the attendee
    // never faces an empty state.
    if (!stopId && ws?.kind === "simple") {
      const { data: created, error: stopErr } = await supabase
        .from("stops")
        .insert({ workspace_id: workspaceId, name: ws.name, order_index: 0 })
        .select("id")
        .single();
      if (stopErr || !created) {
        return NextResponse.json(
          { error: "stop_create_failed", detail: stopErr?.message },
          { status: 500 }
        );
      }
      await supabase
        .from("workspaces")
        .update({ current_stop_id: created.id })
        .eq("id", workspaceId);
      stopId = created.id;
    }
  }

  if (!stopId) {
    return NextResponse.json({ error: "no_current_stop" }, { status: 409 });
  }

  const { data: existing } = await supabase
    .from("check_ins")
    .select("id, stop_id, checked_in_at")
    .eq("stop_id", stopId)
    .eq("user_id", userId)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ check_in: existing, replayed: true });
  }

  const { data: created, error } = await supabase
    .from("check_ins")
    .insert({
      workspace_id: workspaceId,
      stop_id: stopId,
      user_id: userId,
      idempotency_key: parsed.data.idempotencyKey ?? null
    })
    .select("id, stop_id, checked_in_at")
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: "check_in_failed", detail: error?.message },
      { status: 500 }
    );
  }

  if (userId !== callerId) {
    await recordAudit(supabase, {
      workspaceId,
      actorUserId: callerId,
      action: "checkin.by_staff",
      targetType: "user",
      targetId: userId,
      metadata: { stopId }
    });
  }

  return NextResponse.json({ check_in: created, replayed: false });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession, roleAllowed } from "@/lib/workspaces/session";
import { recordAudit } from "@/lib/security/audit";

export const runtime = "nodejs";

const ROLES = ["owner", "organizer", "stop_lead", "crew", "attendee", "sponsor"] as const;
const STATUSES = ["active", "pending", "revoked"] as const;

const Body = z.object({
  initData: z.string().default(""),
  workspaceId: z.string().uuid().optional(),
  membershipId: z.string().uuid(),
  role: z.enum(ROLES).optional(),
  status: z.enum(STATUSES).optional(),
  // Set to a stop id to assign this member as that stop's lead, or null
  // to unassign. Only valid when role is stop_lead.
  stopId: z.string().uuid().nullable().optional()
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
  const { workspaceId, role: callerRole, userId } = session.context;
  if (!roleAllowed(callerRole, ["owner", "organizer"])) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { data: target } = await supabase
    .from("memberships")
    .select("id, workspace_id, user_id, role")
    .eq("id", parsed.data.membershipId)
    .maybeSingle();
  if (!target || target.workspace_id !== workspaceId) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  // Only the owner can change an owner, and the owner can't demote themselves.
  if (target.role === "owner" && callerRole !== "owner") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (target.user_id === userId && parsed.data.role && parsed.data.role !== callerRole) {
    return NextResponse.json({ error: "cannot_change_own_role" }, { status: 409 });
  }

  const patch: Record<string, string> = {};
  if (parsed.data.role) patch.role = parsed.data.role;
  if (parsed.data.status) patch.status = parsed.data.status;
  if (Object.keys(patch).length) {
    const { error } = await supabase
      .from("memberships")
      .update(patch)
      .eq("id", target.id);
    if (error) {
      return NextResponse.json(
        { error: "update_failed", detail: error.message },
        { status: 500 }
      );
    }
  }

  // Stop lead assignment lives on stops.lead_user_id.
  if (parsed.data.stopId !== undefined) {
    if (parsed.data.stopId) {
      const { data: stop } = await supabase
        .from("stops")
        .select("id, workspace_id")
        .eq("id", parsed.data.stopId)
        .maybeSingle();
      if (!stop || stop.workspace_id !== workspaceId) {
        return NextResponse.json({ error: "stop_not_in_workspace" }, { status: 404 });
      }
      await supabase
        .from("stops")
        .update({ lead_user_id: target.user_id })
        .eq("id", parsed.data.stopId);
    } else {
      // Unassign: clear this user from any stop they lead in this workspace.
      await supabase
        .from("stops")
        .update({ lead_user_id: null })
        .eq("workspace_id", workspaceId)
        .eq("lead_user_id", target.user_id);
    }
  }

  await recordAudit(supabase, {
    workspaceId,
    actorUserId: userId,
    action: "member.update",
    targetType: "membership",
    targetId: target.id,
    metadata: {
      role: parsed.data.role ?? null,
      status: parsed.data.status ?? null,
      stopId: parsed.data.stopId === undefined ? null : parsed.data.stopId
    }
  });

  return NextResponse.json({ ok: true });
}

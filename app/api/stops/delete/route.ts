import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession, roleAllowed } from "@/lib/workspaces/session";
import { recordAudit } from "@/lib/security/audit";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().min(1),
  workspaceId: z.string().uuid().optional(),
  stopId: z.string().uuid()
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
  if (!roleAllowed(session.context.role, ["owner", "organizer"])) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { data: target } = await supabase
    .from("stops")
    .select("id, workspace_id")
    .eq("id", parsed.data.stopId)
    .maybeSingle();
  if (!target || target.workspace_id !== session.context.workspaceId) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  // Clear current_stop_id if it points at this one, so the workspace
  // doesn't end up referencing a deleted row.
  await supabase
    .from("workspaces")
    .update({ current_stop_id: null })
    .eq("id", session.context.workspaceId)
    .eq("current_stop_id", target.id);

  const { error } = await supabase.from("stops").delete().eq("id", target.id);
  if (error) {
    return NextResponse.json(
      { error: "delete_failed", detail: error.message },
      { status: 500 }
    );
  }
  await recordAudit(supabase, {
    workspaceId: session.context.workspaceId,
    actorUserId: session.context.userId,
    action: "stop.delete",
    targetType: "stop",
    targetId: target.id
  });
  return NextResponse.json({ ok: true });
}

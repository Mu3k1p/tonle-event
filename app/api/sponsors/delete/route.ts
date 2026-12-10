import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession, roleAllowed } from "@/lib/workspaces/session";
import { recordAudit } from "@/lib/security/audit";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().min(1),
  workspaceId: z.string().uuid().optional(),
  sponsorId: z.string().uuid()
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
  if (!roleAllowed(session.context.role, ["owner"])) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const { data: target } = await supabase
    .from("sponsors")
    .select("id, workspace_id, name")
    .eq("id", parsed.data.sponsorId)
    .maybeSingle();
  if (!target || target.workspace_id !== session.context.workspaceId) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  const { error } = await supabase.from("sponsors").delete().eq("id", target.id);
  if (error) {
    return NextResponse.json(
      { error: "delete_failed", detail: error.message },
      { status: 500 }
    );
  }
  await recordAudit(supabase, {
    workspaceId: session.context.workspaceId,
    actorUserId: session.context.userId,
    action: "sponsor.delete",
    targetType: "sponsor",
    targetId: target.id,
    metadata: { name: target.name }
  });
  return NextResponse.json({ ok: true });
}

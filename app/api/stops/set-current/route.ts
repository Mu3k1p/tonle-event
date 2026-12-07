import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession, roleAllowed } from "@/lib/workspaces/session";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().min(1),
  workspaceId: z.string().uuid().optional(),
  stopId: z.string().uuid().nullable()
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
  const { workspaceId, role } = session.context;

  if (!roleAllowed(role, ["owner", "organizer"])) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  if (parsed.data.stopId) {
    const { data: stop } = await supabase
      .from("stops")
      .select("id, workspace_id")
      .eq("id", parsed.data.stopId)
      .maybeSingle();
    if (!stop || stop.workspace_id !== workspaceId) {
      return NextResponse.json({ error: "stop_not_in_workspace" }, { status: 404 });
    }
  }

  const { error } = await supabase
    .from("workspaces")
    .update({ current_stop_id: parsed.data.stopId })
    .eq("id", workspaceId);

  if (error) {
    return NextResponse.json(
      { error: "update_failed", detail: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession, roleAllowed } from "@/lib/workspaces/session";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().min(1),
  workspaceId: z.string().uuid().optional(),
  stopId: z.string().uuid().optional()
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

  if (!roleAllowed(role, ["owner", "organizer", "stop_lead", "crew"])) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let stopId = parsed.data.stopId ?? null;
  if (!stopId) {
    const { data: ws } = await supabase
      .from("workspaces")
      .select("current_stop_id")
      .eq("id", workspaceId)
      .maybeSingle();
    stopId = ws?.current_stop_id ?? null;
  }
  if (!stopId) {
    return NextResponse.json({ stop: null, checked_in: [] });
  }

  const { data: stop } = await supabase
    .from("stops")
    .select("id, name, workspace_id")
    .eq("id", stopId)
    .maybeSingle();
  if (!stop || stop.workspace_id !== workspaceId) {
    return NextResponse.json({ error: "stop_not_in_workspace" }, { status: 404 });
  }

  const { data: rows } = await supabase
    .from("check_ins")
    .select("id, checked_in_at, user:users(id, first_name, last_name, username)")
    .eq("stop_id", stopId)
    .order("checked_in_at", { ascending: false });

  const checkedIn = (rows ?? []).map((r) => {
    const u = Array.isArray(r.user) ? r.user[0] : r.user;
    return {
      check_in_id: r.id,
      checked_in_at: r.checked_in_at,
      user: u
        ? {
            id: u.id,
            name: `${u.first_name}${u.last_name ? " " + u.last_name : ""}`,
            username: u.username ?? null
          }
        : null
    };
  });

  return NextResponse.json({
    stop: { id: stop.id, name: stop.name },
    checked_in: checkedIn
  });
}

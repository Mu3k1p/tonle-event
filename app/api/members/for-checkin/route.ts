import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession, roleAllowed } from "@/lib/workspaces/session";

export const runtime = "nodejs";

// Lean member list for the Roster's "check someone in" search.
// Returns only user_id + display name + whether already checked in at the
// current stop, so staff can mark missing attendees without a phone.

const Body = z.object({
  initData: z.string().min(1),
  workspaceId: z.string().uuid().optional()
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

  const [memsRes, wsRes] = await Promise.all([
    supabase
      .from("memberships")
      .select("user:users(id, first_name, last_name, username)")
      .eq("workspace_id", workspaceId)
      .eq("status", "active"),
    supabase
      .from("workspaces")
      .select("current_stop_id")
      .eq("id", workspaceId)
      .maybeSingle()
  ]);

  const currentStopId = wsRes.data?.current_stop_id ?? null;
  const members = (memsRes.data ?? [])
    .map((m) => {
      const u = Array.isArray(m.user) ? m.user[0] : m.user;
      if (!u) return null;
      return {
        user_id: u.id,
        name: `${u.first_name}${u.last_name ? " " + u.last_name : ""}`,
        username: u.username ?? null
      };
    })
    .filter((m): m is { user_id: string; name: string; username: string | null } => m !== null);

  let checkedIn = new Set<string>();
  if (currentStopId && members.length) {
    const { data } = await supabase
      .from("check_ins")
      .select("user_id")
      .eq("stop_id", currentStopId);
    checkedIn = new Set((data ?? []).map((r) => r.user_id));
  }

  return NextResponse.json({
    current_stop_id: currentStopId,
    members: members.map((m) => ({
      ...m,
      checked_in: checkedIn.has(m.user_id)
    }))
  });
}

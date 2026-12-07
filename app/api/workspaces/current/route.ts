import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession } from "@/lib/workspaces/session";

export const runtime = "nodejs";

const Body = z.object({ initData: z.string().min(1) });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const supabase = supabaseService();
  const session = await resolveSession(parsed.data.initData, supabase);
  if (!session.ok) {
    // A verified Telegram user with no workspace yet is a valid state.
    if (session.error === "no_workspace") {
      return NextResponse.json({ workspace: null });
    }
    return NextResponse.json({ error: session.error }, { status: session.status });
  }
  const { workspaceId, role, userId } = session.context;

  // current_stop_id is added by the Phase 3 migration; fall back when it
  // isn't there yet so Home works on a Phase 1 database.
  let ws: {
    id: string;
    name: string;
    kind: string;
    join_code: string;
    current_stop_id: string | null;
  } | null = null;

  const full = await supabase
    .from("workspaces")
    .select("id, name, kind, join_code, current_stop_id")
    .eq("id", workspaceId)
    .maybeSingle();

  if (full.error) {
    const basic = await supabase
      .from("workspaces")
      .select("id, name, kind, join_code")
      .eq("id", workspaceId)
      .maybeSingle();
    if (basic.error || !basic.data) {
      return NextResponse.json(
        { error: "workspace_lookup_failed", detail: basic.error?.message },
        { status: 500 }
      );
    }
    ws = { ...basic.data, current_stop_id: null };
  } else if (full.data) {
    ws = full.data;
  }

  if (!ws) {
    return NextResponse.json({ error: "workspace_not_found" }, { status: 404 });
  }

  const { count } = await supabase
    .from("memberships")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId)
    .eq("status", "active");

  let currentStop: {
    id: string;
    name: string;
    description: string | null;
    address: string | null;
    checked_in: boolean;
  } | null = null;

  // Phase 3+ tables are optional: queries silently degrade if a migration
  // has not run yet, so create and join still work on a Phase 1 database.
  if (ws.current_stop_id) {
    const { data: stop, error: stopErr } = await supabase
      .from("stops")
      .select("id, name, description, address")
      .eq("id", ws.current_stop_id)
      .maybeSingle();
    if (!stopErr && stop) {
      const { data: mine } = await supabase
        .from("check_ins")
        .select("id")
        .eq("stop_id", stop.id)
        .eq("user_id", userId)
        .maybeSingle();
      currentStop = { ...stop, checked_in: !!mine };
    }
  }

  const { data: latestAnnouncement } = await supabase
    .from("announcements")
    .select("id, body, sent_at")
    .eq("workspace_id", workspaceId)
    .order("sent_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return NextResponse.json({
    workspace: {
      id: ws.id,
      name: ws.name,
      kind: ws.kind,
      join_code: ws.join_code,
      role,
      member_count: count ?? 1,
      current_stop: currentStop,
      latest_announcement: latestAnnouncement ?? null
    }
  });
}

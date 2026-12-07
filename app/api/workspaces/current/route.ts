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

  const { data: ws, error: wsErr } = await supabase
    .from("workspaces")
    .select("id, name, kind, join_code, current_stop_id")
    .eq("id", workspaceId)
    .maybeSingle();

  if (wsErr || !ws) {
    return NextResponse.json(
      { error: "workspace_lookup_failed", detail: wsErr?.message },
      { status: 500 }
    );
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

  if (ws.current_stop_id) {
    const { data: stop } = await supabase
      .from("stops")
      .select("id, name, description, address")
      .eq("id", ws.current_stop_id)
      .maybeSingle();
    if (stop) {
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

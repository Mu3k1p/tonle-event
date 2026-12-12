import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession } from "@/lib/workspaces/session";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().default(""),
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
    if (session.error === "no_workspace") {
      return NextResponse.json({ workspace: null });
    }
    return NextResponse.json({ error: session.error }, { status: session.status });
  }
  const { workspaceId, role, userId } = session.context;

  const wsRes = await supabase
    .from("workspaces")
    .select("id, name, kind, join_code, current_stop_id, public_slug")
    .eq("id", workspaceId)
    .maybeSingle();
  const ws = wsRes.data;

  if (!ws) {
    return NextResponse.json({ error: "workspace_not_found" }, { status: 404 });
  }

  const [countRes, stopRes, mineRes, annRes] = await Promise.all([
    supabase
      .from("memberships")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("status", "active"),
    ws.current_stop_id
      ? supabase
          .from("stops")
          .select("id, name, description, address")
          .eq("id", ws.current_stop_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    ws.current_stop_id
      ? supabase
          .from("check_ins")
          .select("id")
          .eq("stop_id", ws.current_stop_id)
          .eq("user_id", userId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from("announcements")
      .select("id, body, sent_at")
      .eq("workspace_id", workspaceId)
      .order("sent_at", { ascending: false })
      .limit(1)
      .maybeSingle()
  ]);

  const currentStop =
    stopRes.data && !stopRes.error
      ? { ...stopRes.data, checked_in: !!mineRes.data }
      : null;

  return NextResponse.json({
    workspace: {
      id: ws.id,
      name: ws.name,
      kind: ws.kind,
      join_code: ws.join_code,
      public_slug: ws.public_slug ?? null,
      role,
      member_count: countRes.count ?? 1,
      current_stop: currentStop,
      latest_announcement: annRes.data ?? null
    }
  });
}

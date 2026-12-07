import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession, roleAllowed } from "@/lib/workspaces/session";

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
    return NextResponse.json({ error: session.error }, { status: session.status });
  }
  const { workspaceId, role, userId } = session.context;
  if (!roleAllowed(role, ["owner", "organizer"])) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const [memsRes, stopsRes] = await Promise.all([
    supabase
      .from("memberships")
      .select(
        "id, role, status, joined_at, user:users(id, first_name, last_name, username)"
      )
      .eq("workspace_id", workspaceId)
      .order("joined_at", { ascending: true }),
    supabase
      .from("stops")
      .select("id, name, order_index, lead_user_id")
      .eq("workspace_id", workspaceId)
      .order("order_index", { ascending: true })
  ]);

  const members = (memsRes.data ?? []).map((m) => {
    const u = Array.isArray(m.user) ? m.user[0] : m.user;
    return {
      membership_id: m.id,
      role: m.role,
      status: m.status,
      joined_at: m.joined_at,
      user_id: u?.id ?? null,
      name: u ? `${u.first_name}${u.last_name ? " " + u.last_name : ""}` : "",
      username: u?.username ?? null,
      is_me: u?.id === userId
    };
  });

  return NextResponse.json({
    members,
    stops: (stopsRes.data ?? []).map((s) => ({
      id: s.id,
      name: s.name,
      lead_user_id: s.lead_user_id
    }))
  });
}

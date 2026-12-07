import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession, roleAllowed } from "@/lib/workspaces/session";

export const runtime = "nodejs";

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

  if (!roleAllowed(role, ["owner", "organizer"])) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { data: tickets } = await supabase
    .from("raffle_tickets")
    .select("id, user_id, user:users(id, first_name, last_name, username)")
    .eq("workspace_id", workspaceId);

  const rows = tickets ?? [];
  if (rows.length === 0) {
    return NextResponse.json({ winner: null, ticket_count: 0 });
  }

  const pick = rows[Math.floor(Math.random() * rows.length)];
  const u = Array.isArray(pick.user) ? pick.user[0] : pick.user;

  return NextResponse.json({
    winner: u
      ? {
          id: u.id,
          name: `${u.first_name}${u.last_name ? " " + u.last_name : ""}`,
          username: u.username ?? null
        }
      : null,
    ticket_count: rows.length
  });
}

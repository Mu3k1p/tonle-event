import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession, roleAllowed } from "@/lib/workspaces/session";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().min(1),
  workspaceId: z.string().uuid().optional(),
  body: z.string().trim().min(1).max(500)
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
  const { workspaceId, userId, role } = session.context;

  if (!roleAllowed(role, ["owner", "organizer"])) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { data, error } = await supabase
    .from("announcements")
    .insert({
      workspace_id: workspaceId,
      author_user_id: userId,
      body: parsed.data.body
    })
    .select("id, body, sent_at")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "announcement_failed", detail: error?.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ announcement: data });
}

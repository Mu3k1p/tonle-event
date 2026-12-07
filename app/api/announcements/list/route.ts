import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession } from "@/lib/workspaces/session";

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
  const { workspaceId } = session.context;

  const { data, error } = await supabase
    .from("announcements")
    .select("id, body, sent_at, author:users(first_name, last_name)")
    .eq("workspace_id", workspaceId)
    .order("sent_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json(
      { error: "lookup_failed", detail: error.message },
      { status: 500 }
    );
  }

  const announcements = (data ?? []).map((a) => {
    const u = Array.isArray(a.author) ? a.author[0] : a.author;
    return {
      id: a.id,
      body: a.body,
      sent_at: a.sent_at,
      author_name: u ? `${u.first_name}${u.last_name ? " " + u.last_name : ""}` : null
    };
  });

  return NextResponse.json({ announcements });
}

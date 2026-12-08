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
  const { workspaceId, userId } = session.context;

  const { data, error } = await supabase
    .from("feedback")
    .select("id, rating, comment, created_at, stop:stops(id, name)")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    return NextResponse.json(
      { error: "lookup_failed", detail: error.message },
      { status: 500 }
    );
  }

  const items = (data ?? []).map((r) => {
    const s = Array.isArray(r.stop) ? r.stop[0] : r.stop;
    return {
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      created_at: r.created_at,
      stop_id: s?.id ?? null,
      stop_name: s?.name ?? null
    };
  });

  return NextResponse.json({ feedback: items });
}

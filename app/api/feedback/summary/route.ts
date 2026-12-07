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

  if (!roleAllowed(role, ["owner", "organizer", "stop_lead", "sponsor"])) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const [stopsRes, feedbackRes, checkInsRes] = await Promise.all([
    supabase
      .from("stops")
      .select("id, name, order_index")
      .eq("workspace_id", workspaceId)
      .order("order_index", { ascending: true }),
    supabase
      .from("feedback")
      .select("stop_id, rating, comment, created_at")
      .eq("workspace_id", workspaceId),
    supabase
      .from("check_ins")
      .select("stop_id, user_id")
      .eq("workspace_id", workspaceId)
  ]);

  const stops = stopsRes.data ?? [];
  const feedback = feedbackRes.data ?? [];
  const checkIns = checkInsRes.data ?? [];

  const byStop = new Map<
    string,
    { ratings: number[]; comments: { text: string; created_at: string }[] }
  >();
  for (const f of feedback) {
    const bucket = byStop.get(f.stop_id) ?? { ratings: [], comments: [] };
    bucket.ratings.push(f.rating);
    if (f.comment) bucket.comments.push({ text: f.comment, created_at: f.created_at });
    byStop.set(f.stop_id, bucket);
  }

  const checkInCount = new Map<string, number>();
  for (const c of checkIns) {
    checkInCount.set(c.stop_id, (checkInCount.get(c.stop_id) ?? 0) + 1);
  }

  const perStop = stops.map((s) => {
    const b = byStop.get(s.id) ?? { ratings: [], comments: [] };
    const avg =
      b.ratings.length === 0
        ? null
        : Math.round(
            (b.ratings.reduce((a, c) => a + c, 0) / b.ratings.length) * 10
          ) / 10;
    return {
      stop_id: s.id,
      name: s.name,
      check_ins: checkInCount.get(s.id) ?? 0,
      feedback_count: b.ratings.length,
      average_rating: avg,
      comments: b.comments.slice(0, 20)
    };
  });

  return NextResponse.json({ per_stop: perStop });
}

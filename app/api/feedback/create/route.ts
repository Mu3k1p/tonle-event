import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession } from "@/lib/workspaces/session";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().min(1),
  workspaceId: z.string().uuid().optional(),
  stopId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(500).optional(),
  idempotencyKey: z.string().min(1).max(80).optional()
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

  const { data: stop } = await supabase
    .from("stops")
    .select("id, workspace_id")
    .eq("id", parsed.data.stopId)
    .maybeSingle();
  if (!stop || stop.workspace_id !== workspaceId) {
    return NextResponse.json({ error: "stop_not_in_workspace" }, { status: 404 });
  }

  // Require a check-in first so feedback maps to who was there.
  const { data: checkin } = await supabase
    .from("check_ins")
    .select("id")
    .eq("stop_id", parsed.data.stopId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!checkin) {
    return NextResponse.json({ error: "no_check_in" }, { status: 409 });
  }

  const payload = {
    workspace_id: workspaceId,
    stop_id: parsed.data.stopId,
    user_id: userId,
    rating: parsed.data.rating,
    comment: parsed.data.comment ?? null,
    idempotency_key: parsed.data.idempotencyKey ?? null
  };

  const { data: inserted, error } = await supabase
    .from("feedback")
    .upsert(payload, { onConflict: "stop_id,user_id" })
    .select("id, rating, comment, created_at")
    .single();

  if (error || !inserted) {
    return NextResponse.json(
      { error: "feedback_failed", detail: error?.message },
      { status: 500 }
    );
  }

  // Award one raffle ticket per unique (source, source_id, user_id).
  // Upsert so replays and offline-queue drains don't award extras.
  await supabase
    .from("raffle_tickets")
    .upsert(
      {
        workspace_id: workspaceId,
        user_id: userId,
        source: "feedback",
        source_id: inserted.id
      },
      { onConflict: "source,source_id,user_id", ignoreDuplicates: true }
    );

  return NextResponse.json({ feedback: inserted });
}

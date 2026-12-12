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

  const [stopsRes, wsRes] = await Promise.all([
    supabase
      .from("stops")
      .select(
        "id, name, description, address, starts_at, ends_at, order_index, lead_user_id, crew_notes, capacity, photo_url, contact_phone, activities, resources, map_url"
      )
      .eq("workspace_id", workspaceId)
      .order("order_index", { ascending: true })
      .order("starts_at", { ascending: true, nullsFirst: false }),
    supabase
      .from("workspaces")
      .select("current_stop_id")
      .eq("id", workspaceId)
      .maybeSingle()
  ]);

  if (stopsRes.error) {
    return NextResponse.json(
      { error: "stops_lookup_failed", detail: stopsRes.error.message },
      { status: 500 }
    );
  }
  const stops = stopsRes.data;
  const ws = wsRes.data;

  // Mark stops the caller has already checked in to. Skip the round-trip
  // when there are no stops (empty .in() throws in some clients).
  const stopIds = (stops ?? []).map((s) => s.id);
  const mine = stopIds.length
    ? (
        await supabase
          .from("check_ins")
          .select("stop_id")
          .eq("user_id", userId)
          .in("stop_id", stopIds)
      ).data
    : [];
  const checkedIn = new Set((mine ?? []).map((r) => r.stop_id));

  return NextResponse.json({
    current_stop_id: ws?.current_stop_id ?? null,
    stops: (stops ?? []).map((s) => ({
      ...s,
      checked_in: checkedIn.has(s.id)
    }))
  });
}

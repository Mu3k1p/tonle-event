import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession, roleAllowed } from "@/lib/workspaces/session";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().min(1),
  workspaceId: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).optional(),
  address: z.string().trim().max(200).optional(),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
  leadUserId: z.string().uuid().nullable().optional(),
  crewNotes: z.string().trim().max(1000).optional(),
  capacity: z.number().int().min(0).max(100000).nullable().optional(),
  photoUrl: z.string().trim().url().max(500).optional(),
  contactPhone: z.string().trim().max(40).optional(),
  activities: z.string().trim().max(2000).optional(),
  resources: z.string().trim().max(2000).optional(),
  mapUrl: z.string().trim().url().max(500).optional()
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

  const { data: last } = await supabase
    .from("stops")
    .select("order_index")
    .eq("workspace_id", workspaceId)
    .order("order_index", { ascending: false })
    .limit(1)
    .maybeSingle();

  const order = (last?.order_index ?? -1) + 1;

  const { data: stop, error } = await supabase
    .from("stops")
    .insert({
      workspace_id: workspaceId,
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      address: parsed.data.address ?? null,
      starts_at: parsed.data.startsAt ?? null,
      ends_at: parsed.data.endsAt ?? null,
      order_index: order,
      lead_user_id: parsed.data.leadUserId ?? null,
      crew_notes: parsed.data.crewNotes ?? null,
      capacity: parsed.data.capacity ?? null,
      photo_url: parsed.data.photoUrl ?? null,
      contact_phone: parsed.data.contactPhone ?? null,
      activities: parsed.data.activities ?? null,
      resources: parsed.data.resources ?? null,
      map_url: parsed.data.mapUrl ?? null
    })
    .select(
      "id, name, description, address, starts_at, ends_at, order_index, lead_user_id, crew_notes, capacity, photo_url, contact_phone, activities, resources, map_url"
    )
    .single();

  if (error || !stop) {
    return NextResponse.json(
      { error: "stop_create_failed", detail: error?.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ stop });
}

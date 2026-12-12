import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession, roleAllowed } from "@/lib/workspaces/session";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().min(1),
  workspaceId: z.string().uuid().optional(),
  stopId: z.string().uuid(),
  name: z.string().trim().min(1).max(80).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  address: z.string().trim().max(200).nullable().optional(),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
  leadUserId: z.string().uuid().nullable().optional(),
  crewNotes: z.string().trim().max(1000).nullable().optional(),
  capacity: z.number().int().min(0).max(100000).nullable().optional(),
  photoUrl: z.string().trim().url().max(500).nullable().optional(),
  contactPhone: z.string().trim().max(40).nullable().optional(),
  activities: z.string().trim().max(2000).nullable().optional(),
  resources: z.string().trim().max(2000).nullable().optional(),
  mapUrl: z.string().trim().url().max(500).nullable().optional()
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
  if (!roleAllowed(session.context.role, ["owner", "organizer"])) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { data: target } = await supabase
    .from("stops")
    .select("id, workspace_id")
    .eq("id", parsed.data.stopId)
    .maybeSingle();
  if (!target || target.workspace_id !== session.context.workspaceId) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const patch: Record<string, string | number | null> = {};
  if (parsed.data.name !== undefined) patch.name = parsed.data.name;
  if (parsed.data.description !== undefined) patch.description = parsed.data.description;
  if (parsed.data.address !== undefined) patch.address = parsed.data.address;
  if (parsed.data.startsAt !== undefined) patch.starts_at = parsed.data.startsAt;
  if (parsed.data.endsAt !== undefined) patch.ends_at = parsed.data.endsAt;
  if (parsed.data.leadUserId !== undefined) patch.lead_user_id = parsed.data.leadUserId;
  if (parsed.data.crewNotes !== undefined) patch.crew_notes = parsed.data.crewNotes;
  if (parsed.data.capacity !== undefined) patch.capacity = parsed.data.capacity;
  if (parsed.data.photoUrl !== undefined) patch.photo_url = parsed.data.photoUrl;
  if (parsed.data.contactPhone !== undefined) patch.contact_phone = parsed.data.contactPhone;
  if (parsed.data.activities !== undefined) patch.activities = parsed.data.activities;
  if (parsed.data.resources !== undefined) patch.resources = parsed.data.resources;
  if (parsed.data.mapUrl !== undefined) patch.map_url = parsed.data.mapUrl;
  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ ok: true });
  }

  const { error } = await supabase
    .from("stops")
    .update(patch)
    .eq("id", target.id);
  if (error) {
    return NextResponse.json(
      { error: "update_failed", detail: error.message },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}

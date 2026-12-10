import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession, roleAllowed } from "@/lib/workspaces/session";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().min(1),
  workspaceId: z.string().uuid().optional(),
  sponsorId: z.string().uuid(),
  name: z.string().trim().min(1).max(80).optional(),
  logoUrl: z.string().trim().url().max(500).nullable().optional(),
  tierLabel: z.string().trim().max(40).nullable().optional(),
  boothId: z.string().uuid().nullable().optional()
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
  if (!roleAllowed(session.context.role, ["owner"])) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { data: target } = await supabase
    .from("sponsors")
    .select("id, workspace_id")
    .eq("id", parsed.data.sponsorId)
    .maybeSingle();
  if (!target || target.workspace_id !== session.context.workspaceId) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (parsed.data.boothId) {
    const { data: booth } = await supabase
      .from("booths")
      .select("id, workspace_id")
      .eq("id", parsed.data.boothId)
      .maybeSingle();
    if (!booth || booth.workspace_id !== session.context.workspaceId) {
      return NextResponse.json({ error: "booth_not_found" }, { status: 404 });
    }
  }

  const patch: Record<string, string | null> = {};
  if (parsed.data.name !== undefined) patch.name = parsed.data.name;
  if (parsed.data.logoUrl !== undefined) patch.logo_url = parsed.data.logoUrl;
  if (parsed.data.tierLabel !== undefined) patch.tier_label = parsed.data.tierLabel;
  if (parsed.data.boothId !== undefined) patch.booth_id = parsed.data.boothId;
  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ ok: true });
  }
  const { error } = await supabase.from("sponsors").update(patch).eq("id", target.id);
  if (error) {
    return NextResponse.json(
      { error: "update_failed", detail: error.message },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}

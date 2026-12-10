import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession, roleAllowed } from "@/lib/workspaces/session";
import { generateJoinCode } from "@/lib/workspaces/code";
import { recordAudit } from "@/lib/security/audit";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().min(1),
  workspaceId: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(80),
  logoUrl: z.string().trim().url().max(500).optional(),
  tierLabel: z.string().trim().max(40).optional(),
  boothId: z.string().uuid().optional()
});

const MAX_ATTEMPTS = 5;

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

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const code = generateJoinCode();
    const { data: sponsor, error } = await supabase
      .from("sponsors")
      .insert({
        workspace_id: session.context.workspaceId,
        name: parsed.data.name,
        logo_url: parsed.data.logoUrl ?? null,
        tier_label: parsed.data.tierLabel ?? null,
        booth_id: parsed.data.boothId ?? null,
        code
      })
      .select("id, name, logo_url, tier_label, booth_id, code, created_at")
      .single();
    if (!error && sponsor) {
      await recordAudit(supabase, {
        workspaceId: session.context.workspaceId,
        actorUserId: session.context.userId,
        action: "sponsor.create",
        targetType: "sponsor",
        targetId: sponsor.id,
        metadata: { name: sponsor.name }
      });
      return NextResponse.json({ sponsor });
    }
    if (error?.code === "23505" || error?.message.toLowerCase().includes("duplicate")) {
      continue;
    }
    return NextResponse.json(
      { error: "create_failed", detail: error?.message },
      { status: 500 }
    );
  }
  return NextResponse.json({ error: "collision" }, { status: 500 });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession, roleAllowed } from "@/lib/workspaces/session";
import { generateJoinCode } from "@/lib/workspaces/code";
import { checkRateLimit, LIMITS } from "@/lib/security/rateLimit";
import { recordAudit } from "@/lib/security/audit";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().min(1),
  workspaceId: z.string().uuid().optional(),
  sponsorId: z.string().uuid()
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
  const rl = checkRateLimit(session.context.userId, LIMITS.rotateCode);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "too_many_requests" },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(rl.retryAfterMs / 1000)) }
      }
    );
  }

  const { data: target } = await supabase
    .from("sponsors")
    .select("id, workspace_id")
    .eq("id", parsed.data.sponsorId)
    .maybeSingle();
  if (!target || target.workspace_id !== session.context.workspaceId) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const code = generateJoinCode();
    const { error } = await supabase
      .from("sponsors")
      .update({ code })
      .eq("id", target.id);
    if (!error) {
      await recordAudit(supabase, {
        workspaceId: session.context.workspaceId,
        actorUserId: session.context.userId,
        action: "sponsor.rotate_code",
        targetType: "sponsor",
        targetId: target.id
      });
      return NextResponse.json({ code });
    }
    if (error.code === "23505" || error.message.toLowerCase().includes("duplicate")) {
      continue;
    }
    return NextResponse.json(
      { error: "rotate_failed", detail: error.message },
      { status: 500 }
    );
  }
  return NextResponse.json({ error: "collision" }, { status: 500 });
}

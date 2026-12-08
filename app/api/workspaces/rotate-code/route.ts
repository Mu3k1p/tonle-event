import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession, roleAllowed } from "@/lib/workspaces/session";
import { generateJoinCode } from "@/lib/workspaces/code";
import { checkRateLimit, LIMITS } from "@/lib/security/rateLimit";
import { recordAudit } from "@/lib/security/audit";

export const runtime = "nodejs";

const ROLES = ["crew", "stop_lead", "sponsor", "attendee"] as const;

const Body = z.object({
  initData: z.string().min(1),
  workspaceId: z.string().uuid().optional(),
  role: z.enum(ROLES)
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
  // Only the owner can rotate. Organizers can read codes but not rotate.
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

  const { workspaceId, userId } = session.context;
  const role = parsed.data.role;

  // Generate a unique code, trying a handful of times on collision.
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const code = generateJoinCode();
    const { error } = await supabase
      .from("invite_codes")
      .upsert({ workspace_id: workspaceId, code, role }, { onConflict: "workspace_id,role" });
    if (!error) {
      await recordAudit(supabase, {
        workspaceId,
        actorUserId: userId,
        action: "invite_code.rotate",
        targetType: "invite_code",
        targetId: role,
        // Never log the code itself.
        metadata: { role }
      });
      return NextResponse.json({ role, code });
    }
    if (error.message.toLowerCase().includes("duplicate") || error.code === "23505") {
      continue;
    }
    return NextResponse.json(
      { error: "rotate_failed", detail: error.message },
      { status: 500 }
    );
  }
  return NextResponse.json({ error: "collision" }, { status: 500 });
}

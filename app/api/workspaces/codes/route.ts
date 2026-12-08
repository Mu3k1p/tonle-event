import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession, roleAllowed } from "@/lib/workspaces/session";
import { generateJoinCode } from "@/lib/workspaces/code";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().min(1),
  workspaceId: z.string().uuid().optional()
});

// Returns the current workspace's invite codes, one per role. If any
// expected role code is missing (older workspace), the row is created
// on the fly so the owner can start sharing immediately.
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
  const workspaceId = session.context.workspaceId;

  const { data: existing } = await supabase
    .from("invite_codes")
    .select("code, role")
    .eq("workspace_id", workspaceId);
  const byRole = new Map<string, string>(
    (existing ?? []).map((r) => [r.role, r.code])
  );

  const wanted = ["crew", "stop_lead", "sponsor"] as const;
  const toCreate: { workspace_id: string; code: string; role: string }[] = [];
  for (const role of wanted) {
    if (!byRole.has(role)) {
      toCreate.push({ workspace_id: workspaceId, code: generateJoinCode(), role });
    }
  }
  if (toCreate.length > 0) {
    await supabase
      .from("invite_codes")
      .upsert(toCreate, { onConflict: "workspace_id,role" });
    for (const r of toCreate) byRole.set(r.role, r.code);
  }

  return NextResponse.json({
    codes: wanted.map((role) => ({ role, code: byRole.get(role) ?? "" }))
  });
}

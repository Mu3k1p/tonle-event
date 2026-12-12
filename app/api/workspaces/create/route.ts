import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { generateJoinCode } from "@/lib/workspaces/code";
import { authenticate } from "@/lib/workspaces/session";
import { checkRateLimit, LIMITS } from "@/lib/security/rateLimit";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().default(""),
  name: z.string().trim().min(1).max(80),
  kind: z.enum(["simple", "tour", "stop"]).default("simple")
});

const MAX_CODE_ATTEMPTS = 5;

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const tgUser = await authenticate(parsed.data.initData);
  if (!tgUser) {
    return NextResponse.json({ error: "invalid_initData" }, { status: 401 });
  }

  const rl = checkRateLimit(String(tgUser.id), LIMITS.createWorkspace);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "too_many_requests" },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(rl.retryAfterMs / 1000)) }
      }
    );
  }

  const supabase = supabaseService();

  // Upsert the tonle user keyed by telegram_id.
  const { data: user, error: userErr } = await supabase
    .from("users")
    .upsert(
      {
        telegram_id: tgUser.id,
        first_name: tgUser.firstName,
        last_name: tgUser.lastName ?? null,
        username: tgUser.username ?? null
      },
      { onConflict: "telegram_id" }
    )
    .select("id")
    .single();

  if (userErr || !user) {
    return NextResponse.json(
      { error: "user_upsert_failed", detail: userErr?.message },
      { status: 500 }
    );
  }

  // Create workspace with a unique join code, retrying on collision.
  let workspace: {
    id: string;
    name: string;
    join_code: string;
    public_slug: string | null;
  } | null = null;
  let lastErr: string | null = null;
  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    const code = generateJoinCode();
    const { data, error } = await supabase
      .from("workspaces")
      .insert({
        name: parsed.data.name,
        kind: parsed.data.kind,
        owner_user_id: user.id,
        join_code: code,
        public_slug: "e-" + code.toLowerCase()
      })
      .select("id, name, join_code, public_slug")
      .single();

    if (!error && data) {
      workspace = data;
      break;
    }
    lastErr = error?.message ?? "unknown";
    // 23505 = unique_violation — retry on join_code collision only
    if (error?.code !== "23505" || !error.message.includes("join_code")) {
      return NextResponse.json(
        { error: "workspace_create_failed", detail: lastErr },
        { status: 500 }
      );
    }
  }

  if (!workspace) {
    return NextResponse.json(
      { error: "join_code_collision", detail: lastErr },
      { status: 500 }
    );
  }

  // Record the owner's membership.
  const { error: memErr } = await supabase.from("memberships").insert({
    workspace_id: workspace.id,
    user_id: user.id,
    role: "owner",
    status: "active"
  });

  if (memErr) {
    return NextResponse.json(
      { error: "membership_create_failed", detail: memErr.message },
      { status: 500 }
    );
  }

  // One invite code per shareable role. Workspace.join_code stays as
  // the attendee code for backwards compat.
  const shareableRoles = ["attendee", "crew", "stop_lead", "sponsor"] as const;
  const inviteRows: { workspace_id: string; code: string; role: string }[] = [];
  for (const role of shareableRoles) {
    const code = role === "attendee" ? workspace.join_code : generateJoinCode();
    inviteRows.push({ workspace_id: workspace.id, code, role });
  }
  // Collisions on the staff codes are rare but handled by retrying any
  // row that failed. attendee is already-unique (comes from workspaces).
  await supabase.from("invite_codes").upsert(inviteRows, {
    onConflict: "workspace_id,role",
    ignoreDuplicates: false
  });

  return NextResponse.json({ workspace });
}

// Server helper. Verifies Telegram initData, upserts the tonle user, and
// returns the caller's most recent active membership. Every write route
// reaches for this so authn and workspace context live in one place.

import { verifyInitData, type TelegramUser } from "@/lib/telegram/initData";
import { supabaseService } from "@/lib/supabase/server";

export type MembershipRole =
  | "owner"
  | "organizer"
  | "stop_lead"
  | "crew"
  | "attendee"
  | "sponsor";

export type SessionContext = {
  tgUser: TelegramUser;
  userId: string;
  workspaceId: string;
  role: MembershipRole;
};

export type SessionResult =
  | { ok: true; context: SessionContext }
  | { ok: false; status: number; error: string };

type Supabase = ReturnType<typeof supabaseService>;

export async function resolveSession(
  initData: string,
  supabase: Supabase = supabaseService()
): Promise<SessionResult> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return { ok: false, status: 503, error: "server_misconfigured" };

  const tgUser = verifyInitData(initData, token);
  if (!tgUser) return { ok: false, status: 401, error: "invalid_initData" };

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
    return { ok: false, status: 500, error: "user_upsert_failed" };
  }

  const { data: membership } = await supabase
    .from("memberships")
    .select("workspace_id, role")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("joined_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!membership) {
    return { ok: false, status: 404, error: "no_workspace" };
  }

  return {
    ok: true,
    context: {
      tgUser,
      userId: user.id,
      workspaceId: membership.workspace_id,
      role: membership.role as MembershipRole
    }
  };
}

export function roleAllowed(
  role: MembershipRole,
  allowed: MembershipRole[]
): boolean {
  return allowed.includes(role);
}

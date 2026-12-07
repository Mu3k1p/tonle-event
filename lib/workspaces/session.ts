// Server helper. Verifies Telegram initData, upserts the tonle user, and
// returns the caller's most recent active membership. Every write route
// reaches for this so authn and workspace context live in one place.
//
// When DEV_SECRET is set on the server, requests can also authenticate
// via httpOnly cookies set by /api/dev-login, so the app works in a
// plain browser outside Telegram. The cookies are only set after a
// correct secret is submitted, so this doesn't open the app to anyone.

import { cookies } from "next/headers";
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

// Resolves the Telegram user from initData, or from dev cookies when
// DEV_SECRET is set. Returns null on neither.
export async function authenticate(
  initData: string | null | undefined
): Promise<TelegramUser | null> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (initData && token) {
    const tgUser = verifyInitData(initData, token);
    if (tgUser) return tgUser;
  }
  if (!process.env.DEV_SECRET) return null;
  const store = await cookies();
  const id = store.get("tonle_dev_id")?.value;
  const name = store.get("tonle_dev_name")?.value;
  if (!id || !name) return null;
  const n = Number(id);
  if (!Number.isFinite(n)) return null;
  return { id: n, firstName: name };
}

export async function resolveSession(
  initData: string,
  supabase: Supabase = supabaseService(),
  requestedWorkspaceId?: string | null
): Promise<SessionResult> {
  const tgUser = await authenticate(initData);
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

  // If the caller named a workspace, use that one when they're an active
  // member of it. Otherwise fall back to their most recent membership.
  if (requestedWorkspaceId) {
    const { data: picked } = await supabase
      .from("memberships")
      .select("workspace_id, role")
      .eq("user_id", user.id)
      .eq("workspace_id", requestedWorkspaceId)
      .eq("status", "active")
      .maybeSingle();
    if (picked) {
      return {
        ok: true,
        context: {
          tgUser,
          userId: user.id,
          workspaceId: picked.workspace_id,
          role: picked.role as MembershipRole
        }
      };
    }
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

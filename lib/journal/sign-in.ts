// Turns a verified Telegram user into a Journal session, if they are staff.
import type { TelegramUser } from "@/lib/telegram/initData";
import { journalConfig } from "@/lib/journal/config";
import { journalDb } from "@/lib/journal/db";
import { createSessionToken } from "@/lib/journal/session-token";
import { findStaffRole, upsertTelegramUser } from "@/lib/journal/staff";
import type { JournalRole } from "@/lib/journal/workflow";

export type SignInResult =
  | { ok: true; userId: string; role: JournalRole; token: string }
  | { ok: false; userId: string; error: "not_staff" };

export async function startSession(tg: TelegramUser, ipHash = ""): Promise<SignInResult> {
  const cfg = journalConfig();
  const userId = await upsertTelegramUser(tg);
  const role = await findStaffRole(userId, cfg.workspaceId);
  if (!role) return { ok: false, userId, error: "not_staff" };
  await journalDb().from("activity_log").insert({
    workspace_id: cfg.workspaceId, actor_user_id: userId, verb: "staff.signed_in",
    target_type: "user", target_id: userId, target_label: tg.firstName, ip_hash: ipHash
  });
  return { ok: true, userId, role, token: createSessionToken(userId, cfg.sessionSecret) };
}

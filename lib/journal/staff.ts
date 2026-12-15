// Identity and Journal roles. Identity is the main site's public.users row,
// keyed by Telegram id (same upsert as lib/workspaces/session.ts); the Journal
// role comes only from journal.staff.
import type { TelegramUser } from "@/lib/telegram/initData";
import type { JournalRole } from "@/lib/journal/workflow";
import { journalDb, publicDb } from "@/lib/journal/db";

export async function upsertTelegramUser(tg: Pick<TelegramUser, "id" | "firstName" | "lastName" | "username">): Promise<string> {
  const { data, error } = await publicDb()
    .from("users")
    .upsert(
      { telegram_id: tg.id, first_name: tg.firstName, last_name: tg.lastName ?? null, username: tg.username ?? null },
      { onConflict: "telegram_id" }
    )
    .select("id")
    .single();
  if (error || !data) throw new Error(`user_upsert_failed: ${error?.message ?? "no row"}`);
  return data.id as string;
}

export async function findStaffRole(userId: string, workspaceId: string): Promise<JournalRole | null> {
  const { data, error } = await journalDb()
    .from("staff")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`staff_lookup_failed: ${error.message}`);
  return (data?.role as JournalRole | undefined) ?? null;
}

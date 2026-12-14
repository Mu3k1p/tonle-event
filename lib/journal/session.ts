// Staff session for the Journal dashboard (server only).
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { journalConfig } from "@/lib/journal/config";
import { readSessionToken, SESSION_MAX_AGE_SECONDS } from "@/lib/journal/session-token";
import { findStaffRole } from "@/lib/journal/staff";
import type { JournalRole } from "@/lib/journal/workflow";

export const SESSION_COOKIE = "tonle_journal";

export type JournalSession = { userId: string; role: JournalRole; workspaceId: string };

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS
  };
}

/** The signed-in staff member, or null. The role is read fresh from journal.staff each time. */
export async function getJournalSession(): Promise<JournalSession | null> {
  const cfg = journalConfig();
  const store = await cookies();
  const parsed = readSessionToken(store.get(SESSION_COOKIE)?.value ?? "", cfg.sessionSecret);
  if (!parsed) return null;
  const role = await findStaffRole(parsed.userId, cfg.workspaceId);
  return role ? { userId: parsed.userId, role, workspaceId: cfg.workspaceId } : null;
}

/** Admins pass every role check; no roles means any staff member. */
export function roleAllows(role: JournalRole, allowed: JournalRole[]): boolean {
  return role === "admin" || allowed.length === 0 || allowed.includes(role);
}

type Guard = { ok: true; session: JournalSession } | { ok: false; response: NextResponse };

/** For route handlers: 401 when signed out, 403 when the role is not allowed. */
export async function requireJournalRole(...allowed: JournalRole[]): Promise<Guard> {
  const session = await getJournalSession();
  if (!session) return { ok: false, response: NextResponse.json({ error: "signed_out" }, { status: 401 }) };
  if (!roleAllows(session.role, allowed)) {
    return { ok: false, response: NextResponse.json({ error: "forbidden" }, { status: 403 }) };
  }
  return { ok: true, session };
}

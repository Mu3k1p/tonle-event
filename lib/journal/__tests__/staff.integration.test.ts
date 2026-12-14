// Runs against the Supabase dev project when .env.local has its keys; skipped otherwise.
import { describe, expect, it } from "vitest";
import { findStaffRole, upsertTelegramUser } from "@/lib/journal/staff";

const live = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.JOURNAL_WORKSPACE_ID);

describe.skipIf(!live)("staff lookup (dev database)", () => {
  it("finds the development admin's role", async () => {
    const userId = await upsertTelegramUser({ id: 900000001, firstName: "Dev", lastName: "Admin" });
    expect(await findStaffRole(userId, process.env.JOURNAL_WORKSPACE_ID!)).toBe("admin");
  });

  it("returns null for someone who is not on the staff list", async () => {
    const userId = await upsertTelegramUser({ id: 900000099, firstName: "Visitor" });
    expect(await findStaffRole(userId, process.env.JOURNAL_WORKSPACE_ID!)).toBeNull();
  });
});

import { startSession } from "@/lib/journal/sign-in";
import { readSessionToken } from "@/lib/journal/session-token";
import { journalConfig } from "@/lib/journal/config";

describe.skipIf(!live)("startSession (dev database)", () => {
  it("issues a session for staff", async () => {
    const result = await startSession({ id: 900000001, firstName: "Dev", lastName: "Admin" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.role).toBe("admin");
      expect(readSessionToken(result.token, journalConfig().sessionSecret)?.userId).toBe(result.userId);
    }
  });

  it("refuses people who are not staff, without a token", async () => {
    const result = await startSession({ id: 900000099, firstName: "Visitor" });
    expect(result).toMatchObject({ ok: false, error: "not_staff" });
    expect("token" in result).toBe(false);
  });
});

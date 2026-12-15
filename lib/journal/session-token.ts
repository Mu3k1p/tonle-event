// Signed, expiring session token for Journal staff: base64url(JSON).base64url(HMAC-SHA256).
// Holds only the user id; the role is looked up fresh on every request, so
// removing someone from journal.staff takes effect immediately.
import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function assertSecret(secret: string) {
  if (!secret || secret.length < 32) throw new Error("JOURNAL_SESSION_SECRET must be at least 32 characters.");
}

export function createSessionToken(userId: string, secret: string, nowSeconds = Math.floor(Date.now() / 1000)): string {
  assertSecret(secret);
  const payload = Buffer.from(JSON.stringify({ u: userId, e: nowSeconds + SESSION_MAX_AGE_SECONDS })).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

export function readSessionToken(
  token: string,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000)
): { userId: string } | null {
  if (!token || !secret) return null;
  const [payload, sig, extra] = token.split(".");
  if (!payload || !sig || extra !== undefined) return null;
  const expected = Buffer.from(sign(payload, secret));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { u?: unknown; e?: unknown };
    if (typeof data.u !== "string" || typeof data.e !== "number" || data.e < nowSeconds) return null;
    return { userId: data.u };
  } catch {
    return null;
  }
}

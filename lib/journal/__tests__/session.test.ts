import { describe, expect, it } from "vitest";
import { createSessionToken, readSessionToken, SESSION_MAX_AGE_SECONDS } from "@/lib/journal/session-token";

const SECRET = "test-secret-for-sessions-0123456789";
const USER = "11111111-1111-1111-1111-111111111111";
const NOW = 1_800_000_000;

describe("session tokens", () => {
  it("round-trips a user id", () => {
    const token = createSessionToken(USER, SECRET, NOW);
    expect(readSessionToken(token, SECRET, NOW + 60)).toEqual({ userId: USER });
  });

  it("rejects a tampered token", () => {
    const token = createSessionToken(USER, SECRET, NOW);
    const [payload, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ u: "22222222-2222-2222-2222-222222222222", e: NOW + 999 })).toString("base64url");
    expect(readSessionToken(`${forged}.${sig}`, SECRET, NOW)).toBeNull();
    expect(readSessionToken(`${payload}.AAAA`, SECRET, NOW)).toBeNull();
  });

  it("expires after the session lifetime", () => {
    const token = createSessionToken(USER, SECRET, NOW);
    expect(readSessionToken(token, SECRET, NOW + SESSION_MAX_AGE_SECONDS + 1)).toBeNull();
  });

  it("rejects a token made with another secret, and junk", () => {
    expect(readSessionToken(createSessionToken(USER, "another-secret-xxxxxxxxxxxxxxxxxxxx", NOW), SECRET, NOW)).toBeNull();
    expect(readSessionToken("not-a-token", SECRET, NOW)).toBeNull();
    expect(readSessionToken("", SECRET, NOW)).toBeNull();
  });

  it("refuses to work without a strong secret", () => {
    expect(() => createSessionToken(USER, "short", NOW)).toThrow();
  });
});

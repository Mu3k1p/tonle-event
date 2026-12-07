// The only place that imports Node crypto for Telegram verification.

import { createHmac, timingSafeEqual } from "node:crypto";

export type TelegramUser = {
  id: number;
  firstName: string;
  lastName?: string;
  username?: string;
  languageCode?: string;
};

// Reject initData older than this. Telegram recommends ~24 hours.
const MAX_AGE_SECONDS = 86400;

function hexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}

export function verifyInitData(
  initData: string,
  botToken: string
): TelegramUser | null {
  const url = new URLSearchParams(initData);
  const hash = url.get("hash");
  if (!hash) return null;
  url.delete("hash");

  const dataCheckString = [...url.entries()]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join("\n");

  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const expected = createHmac("sha256", secretKey)
    .update(dataCheckString)
    .digest("hex");
  if (!hexEqual(expected, hash)) return null;

  const authDate = Number(url.get("auth_date"));
  if (!Number.isFinite(authDate) || authDate <= 0) return null;
  if (Date.now() / 1000 - authDate > MAX_AGE_SECONDS) return null;

  const userRaw = url.get("user");
  if (!userRaw) return null;
  try {
    const u = JSON.parse(userRaw);
    // Telegram sends "" (not undefined) when a field is unset; normalize
    // so the users table check constraints (length between 1 and 80) pass.
    const blank = (v: unknown) =>
      typeof v === "string" && v.length > 0 ? v : undefined;
    return {
      id: u.id,
      firstName: u.first_name,
      lastName: blank(u.last_name),
      username: blank(u.username),
      languageCode: blank(u.language_code)
    };
  } catch {
    return null;
  }
}

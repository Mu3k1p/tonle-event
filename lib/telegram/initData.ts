// Phase 1 stub. The only place that imports the Telegram SDK.
// Server-side verification of initData belongs here when the dev bot exists.

import { createHmac } from "node:crypto";

export type TelegramUser = {
  id: number;
  firstName: string;
  lastName?: string;
  username?: string;
  languageCode?: string;
};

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
  if (expected !== hash) return null;

  const userRaw = url.get("user");
  if (!userRaw) return null;
  try {
    const u = JSON.parse(userRaw);
    return {
      id: u.id,
      firstName: u.first_name,
      lastName: u.last_name,
      username: u.username,
      languageCode: u.language_code
    };
  } catch {
    return null;
  }
}

// Telegram Login Widget check for the web dashboard. Inside the Mini App the
// main site's verifyInitData is used instead; both end up as a TelegramUser.
// https://core.telegram.org/widgets/login#checking-authorization
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { TelegramUser } from "@/lib/telegram/initData";

const MAX_AGE_SECONDS = 86_400;

export function verifyLoginWidget(
  fields: Record<string, string>,
  botToken: string,
  nowSeconds: number = Date.now() / 1000
): TelegramUser | null {
  const { hash, ...rest } = fields;
  if (!hash || !botToken || !/^[a-f0-9]{64}$/.test(hash)) return null;

  const check = Object.keys(rest).sort().map((k) => `${k}=${rest[k]}`).join("\n");
  const secret = createHash("sha256").update(botToken).digest();
  const expected = createHmac("sha256", secret).update(check).digest();
  if (!timingSafeEqual(expected, Buffer.from(hash, "hex"))) return null;

  const authDate = Number(rest.auth_date);
  if (!Number.isFinite(authDate) || authDate <= 0 || nowSeconds - authDate > MAX_AGE_SECONDS) return null;

  const id = Number(rest.id);
  if (!Number.isSafeInteger(id) || id <= 0 || !rest.first_name) return null;
  const blank = (v?: string) => (v && v.length > 0 ? v : undefined);
  return {
    id,
    firstName: rest.first_name,
    lastName: blank(rest.last_name),
    username: blank(rest.username),
    languageCode: blank(rest.language_code)
  };
}

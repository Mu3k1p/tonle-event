import { createHash, createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyLoginWidget } from "@/lib/telegram/loginWidget";

const TOKEN = "123456:TEST-bot-token";
const NOW = 1_800_000_000;

function sign(fields: Record<string, string>, token = TOKEN): Record<string, string> {
  const check = Object.keys(fields).sort().map((k) => `${k}=${fields[k]}`).join("\n");
  const secret = createHash("sha256").update(token).digest();
  return { ...fields, hash: createHmac("sha256", secret).update(check).digest("hex") };
}

const login = { id: "900000001", first_name: "Dara", username: "dara_k", auth_date: String(NOW - 60) };

describe("verifyLoginWidget", () => {
  it("accepts a genuine login", () => {
    expect(verifyLoginWidget(sign(login), TOKEN, NOW)).toEqual({
      id: 900000001, firstName: "Dara", lastName: undefined, username: "dara_k", languageCode: undefined
    });
  });

  it("rejects a tampered field", () => {
    expect(verifyLoginWidget({ ...sign(login), id: "900000002" }, TOKEN, NOW)).toBeNull();
  });

  it("rejects a login older than 24 hours", () => {
    const old = sign({ ...login, auth_date: String(NOW - 86_401) });
    expect(verifyLoginWidget(old, TOKEN, NOW)).toBeNull();
  });

  it("rejects a login signed for another bot", () => {
    expect(verifyLoginWidget(sign(login, "999:other"), TOKEN, NOW)).toBeNull();
  });

  it("rejects a missing hash or missing token", () => {
    expect(verifyLoginWidget(login, TOKEN, NOW)).toBeNull();
    expect(verifyLoginWidget(sign(login), "", NOW)).toBeNull();
  });
});

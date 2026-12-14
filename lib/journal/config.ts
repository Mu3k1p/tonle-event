// Journal settings from the environment. Server only.
export function journalConfig() {
  const workspaceId = process.env.JOURNAL_WORKSPACE_ID ?? "";
  const sessionSecret = process.env.JOURNAL_SESSION_SECRET ?? "";
  if (!workspaceId) throw new Error("Missing JOURNAL_WORKSPACE_ID. Fill .env.local.");
  if (!sessionSecret) throw new Error("Missing JOURNAL_SESSION_SECRET. Fill .env.local.");
  return {
    workspaceId,
    // Bound to the environment, so a session made on a preview is not valid in production.
    sessionSecret: `${sessionSecret}|${process.env.VERCEL_ENV ?? "local"}`,
    botToken: process.env.TELEGRAM_BOT_TOKEN ?? "",
    botUsername: process.env.TELEGRAM_BOT_USERNAME ?? "",
    // Same rule as the main site's /api/dev-login.
    devLoginEnabled: Boolean(process.env.DEV_SECRET) && process.env.VERCEL_ENV !== "production"
  };
}

// Small helpers shared by Journal route handlers.
import { createHash } from "node:crypto";

/** Client address for rate limiting, from Vercel's forwarding header. */
export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

/** One-way, daily-rotating code for the activity log; the raw address is never stored. */
export function ipHash(req: Request): string {
  const day = new Date().toISOString().slice(0, 10);
  return createHash("sha256").update(`${clientIp(req)}|${day}|${process.env.JOURNAL_SESSION_SECRET ?? ""}`).digest("hex").slice(0, 32);
}

// Reading statistics without storing anyone's address: a one-way code from
// address + browser + day + secret, which changes every day.
import { createHash } from "node:crypto";

export function visitorHash(ip: string, userAgent: string, secret: string, now = new Date()): string {
  const day = now.toISOString().slice(0, 10);
  return createHash("sha256").update(`${ip}|${userAgent}|${day}|${secret}`).digest("hex");
}

export function deviceFrom(userAgent: string): "mobile" | "tablet" | "desktop" {
  const ua = userAgent.toLowerCase();
  if (/ipad|tablet|(android(?!.*mobile))/.test(ua)) return "tablet";
  if (/mobi|iphone|android/.test(ua)) return "mobile";
  return "desktop";
}

/** Domain of the page that sent the reader, or "" for direct visits and our own pages. */
export function referrerDomain(referrer: string, ownHost: string): string {
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "").toLowerCase();
    return host === ownHost.replace(/^www\./, "").toLowerCase() ? "" : host.slice(0, 255);
  } catch {
    return "";
  }
}

const BOTS = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i;
export function isBot(userAgent: string): boolean {
  return !userAgent || BOTS.test(userAgent);
}

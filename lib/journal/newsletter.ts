// Newsletter building blocks with no database access: address checks, signed
// click links, and the two emails (confirmation and campaign) in TONLE colours.
import { createHmac, timingSafeEqual } from "node:crypto";
import { escapeHtml } from "@/lib/journal/render";

export function normalizeEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  if (email.length < 6 || email.length > 254) return null;
  return /^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(email) ? email : null;
}

function sign(delivery: string, url: string, secret: string): string {
  return createHmac("sha256", secret).update(`${delivery}|${url}`).digest("base64url").slice(0, 32);
}

export function clickUrl(site: string, delivery: string, url: string, secret: string): string {
  if (!secret) throw new Error("JOURNAL_SESSION_SECRET is required to sign newsletter links.");
  const q = new URLSearchParams({ d: delivery, u: url, s: sign(delivery, url, secret) });
  return `${site}/api/journal/newsletter/click?${q}`;
}

/** The destination, if the signature matches; otherwise null. */
export function verifyClick(p: { d: string; u: string; s: string }, secret: string): string | null {
  // Without a secret anyone could sign links, so nothing is trusted.
  if (!secret || !p.d || !p.u || !p.s || !/^https?:\/\//.test(p.u)) return null;
  const a = Buffer.from(sign(p.d, p.u, secret));
  const b = Buffer.from(p.s);
  return a.length === b.length && timingSafeEqual(a, b) ? p.u : null;
}

const FOREST = "#0B2E22", BRONZE = "#A1703B", IVORY = "#F5F1E8", INK = "#121212";

function shell(lang: "km" | "en", preheader: string, inner: string, footer: string): string {
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<title>TONLE JOURNAL</title></head><body style="margin:0;background:${IVORY};font-family:Manrope,Arial,sans-serif;color:${INK}">` +
    `<span style="display:none;max-height:0;overflow:hidden">${escapeHtml(preheader)}</span>` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${IVORY}"><tr><td align="center" style="padding:24px 12px">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">` +
    `<tr><td style="background:${FOREST};border-radius:16px 16px 0 0;padding:20px 28px">` +
    `<span style="color:${IVORY};font-weight:800;letter-spacing:4px;font-size:14px">TONLE</span> ` +
    `<span style="color:${BRONZE};font-weight:700;letter-spacing:4px;font-size:10px">JOURNAL</span></td></tr>` +
    `<tr><td style="background:#ffffff;padding:28px;border-radius:0 0 16px 16px">${inner}</td></tr>` +
    `<tr><td style="padding:20px 28px;font-size:12px;line-height:1.6;color:#6b6b6b;text-align:center">${footer}` +
    `<br>Powered by Tonle Technologies</td></tr></table></td></tr></table></body></html>`;
}

function button(href: string, label: string): string {
  return `<a href="${escapeHtml(href)}" style="display:inline-block;background:${FOREST};color:${IVORY};text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px">${escapeHtml(label)}</a>`;
}

export function confirmationEmail(lang: "km" | "en", confirmUrl: string) {
  const t = lang === "km"
    ? { subject: "សូមបញ្ជាក់ការជាវ TONLE JOURNAL", lead: "សូមចុចប៊ូតុងខាងក្រោម ដើម្បីបញ្ជាក់ការជាវរបស់អ្នក។", button: "បញ្ជាក់ការជាវ", ignore: "ប្រសិនបើអ្នកមិនបានស្នើសុំ សូមមិនអើពើអ៊ីមែលនេះ។ យើងនឹងមិនផ្ញើអ្វីទៀតទេ។" }
    : { subject: "Confirm your TONLE JOURNAL subscription", lead: "Press the button below to confirm your subscription.", button: "Confirm subscription", ignore: "If you did not ask for this, ignore this email. We will not send anything else." };
  const inner = `<h1 style="margin:0 0 12px;font-size:22px;color:${FOREST}">${escapeHtml(t.subject)}</h1>` +
    `<p style="margin:0 0 20px;font-size:15px;line-height:1.6">${escapeHtml(t.lead)}</p>${button(confirmUrl, t.button)}` +
    `<p style="margin:20px 0 0;font-size:12px;color:#6b6b6b;word-break:break-all">${escapeHtml(confirmUrl)}</p>`;
  return {
    subject: t.subject,
    html: shell(lang, t.lead, inner, escapeHtml(t.ignore)),
    text: `${t.subject}\n\n${t.lead}\n${confirmUrl}\n\n${t.ignore}\n\nPowered by Tonle Technologies`
  };
}

export type CampaignArticle = { title: string; excerpt: string; url: string; image: string | null; pillar: string };

export function campaignEmail(o: {
  lang: "km" | "en"; subject: string; preheader: string; introHtml: string; articles: CampaignArticle[];
  link: (url: string) => string; unsubscribeUrl: string; siteUrl: string;
}) {
  const t = o.lang === "km"
    ? { read: "អានបន្ត", why: "អ្នកទទួលអ៊ីមែលនេះ ព្រោះអ្នកបានជាវ TONLE JOURNAL។", unsub: "ឈប់ជាវ", site: "ចូលមើលទស្សនាវដ្តី" }
    : { read: "Read the story", why: "You receive this email because you subscribed to TONLE JOURNAL.", unsub: "Unsubscribe", site: "Visit the Journal" };
  const cards = o.articles.map((a) =>
    `<tr><td style="padding:0 0 24px">` +
    (a.image ? `<a href="${escapeHtml(o.link(a.url))}"><img src="${escapeHtml(a.image)}" width="544" alt="" style="width:100%;max-width:544px;height:auto;border-radius:12px;display:block"></a>` : "") +
    `<p style="margin:12px 0 4px;font-size:10px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${BRONZE}">${escapeHtml(a.pillar)}</p>` +
    `<h2 style="margin:0 0 6px;font-size:19px;line-height:1.3"><a href="${escapeHtml(o.link(a.url))}" style="color:${INK};text-decoration:none">${escapeHtml(a.title)}</a></h2>` +
    `<p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#444">${escapeHtml(a.excerpt)}</p>` +
    `<a href="${escapeHtml(o.link(a.url))}" style="font-size:13px;font-weight:700;color:${FOREST}">${escapeHtml(t.read)} →</a></td></tr>`).join("");
  const inner = `<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;color:${FOREST}">${escapeHtml(o.subject)}</h1>` +
    (o.introHtml ? `<div style="font-size:15px;line-height:1.7;margin:0 0 24px">${o.introHtml}</div>` : "") +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${cards}</table>` +
    `<p style="margin:8px 0 0;text-align:center">${button(o.link(`${o.siteUrl}/journal`), t.site)}</p>`;
  const footer = `${escapeHtml(t.why)}<br><a href="${escapeHtml(o.unsubscribeUrl)}" style="color:${FOREST}">${escapeHtml(t.unsub)}</a>`;
  const text = [o.subject, "", ...o.articles.flatMap((a) => [`${a.title}`, a.excerpt, a.url, ""]), `${t.unsub}: ${o.unsubscribeUrl}`, "", "Powered by Tonle Technologies"].join("\n");
  return { html: shell(o.lang, o.preheader || o.subject, inner, footer), text };
}

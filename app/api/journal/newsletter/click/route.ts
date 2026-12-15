import { NextResponse } from "next/server";
import { journalDb } from "@/lib/journal/db";
import { verifyClick } from "@/lib/journal/newsletter";
import { siteUrl } from "@/lib/journal/seo";

export const runtime = "nodejs";

// Signed redirect: counts the first click on a newsletter link, then sends the
// reader on. A tampered link goes to the Journal homepage instead.
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const p = { d: q.get("d") ?? "", u: q.get("u") ?? "", s: q.get("s") ?? "" };
  const target = verifyClick(p, process.env.JOURNAL_SESSION_SECRET ?? "");
  if (!target) return NextResponse.redirect(`${siteUrl()}/journal`, 302);
  if (/^[0-9a-f-]{36}$/i.test(p.d)) await journalDb().rpc("record_click", { p_delivery_token: p.d });
  return NextResponse.redirect(target, 302);
}

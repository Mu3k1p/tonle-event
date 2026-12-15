import { NextResponse } from "next/server";
import { z } from "zod";
import { journalDb } from "@/lib/journal/db";
import { sanitizeContent, validateContent } from "@/lib/journal/render";
import { check, staffRoute } from "@/lib/journal/route";

export const runtime = "nodejs";

const Body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("list") }),
  z.object({
    op: z.literal("save"), slug: z.enum(["about", "privacy"]), title: z.string().trim().min(1).max(200),
    intro: z.string().trim().max(300).default(""), body: z.record(z.unknown()), needsReview: z.boolean().default(false)
  })
]);

export const POST = staffRoute(["editor"], Body, async (b, s) => {
  const db = journalDb();
  if (b.op === "list") {
    return { items: check(await db.from("pages").select("slug, title, intro, body, needs_review, updated_at").eq("workspace_id", s.workspaceId).order("slug")) };
  }
  const problems = validateContent(b.body);
  if (problems.length) return NextResponse.json({ error: "invalid_content", messages: problems }, { status: 400 });
  check(await db.from("pages").update({ title: b.title, intro: b.intro, body: sanitizeContent(b.body), needs_review: b.needsReview, updated_by: s.userId })
    .eq("workspace_id", s.workspaceId).eq("slug", b.slug));
  return { ok: true };
});

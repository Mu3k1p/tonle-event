import { NextResponse } from "next/server";
import { z } from "zod";
import { tagSlug } from "@/lib/journal/article-save";
import { journalDb } from "@/lib/journal/db";
import { check, staffRoute } from "@/lib/journal/route";

export const runtime = "nodejs";

const uuid = z.string().uuid();
const Body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("list"), q: z.string().trim().max(60).optional() }),
  z.object({ op: z.literal("rename"), id: uuid, name: z.string().trim().min(1).max(60) }),
  z.object({ op: z.literal("delete"), id: uuid })
]);

export const POST = staffRoute(["editor", "author"], Body, async (b, s) => {
  const db = journalDb();
  if (b.op === "list") {
    let q = db.from("tags").select("id, name, slug, article_tags(count)").eq("workspace_id", s.workspaceId).order("name").limit(500);
    if (b.q) q = q.ilike("name", `%${b.q.replace(/[%_\\]/g, " ")}%`);
    const rows = check(await q) as unknown as { id: string; name: string; slug: string; article_tags: { count: number }[] }[];
    return { items: rows.map((t) => ({ id: t.id, name: t.name, slug: t.slug, articleCount: t.article_tags[0]?.count ?? 0 })) };
  }
  if (s.role === "author") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (b.op === "rename") {
    const res = await db.from("tags").update({ name: b.name, slug: tagSlug(b.name) }).eq("id", b.id).eq("workspace_id", s.workspaceId);
    if (res.error?.code === "23505") return NextResponse.json({ error: "duplicate", message: "That tag already exists." }, { status: 409 });
    check(res);
    return { ok: true };
  }
  check(await db.from("tags").delete().eq("id", b.id).eq("workspace_id", s.workspaceId));
  return { ok: true };
});

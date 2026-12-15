import { NextResponse } from "next/server";
import { z } from "zod";
import { journalDb } from "@/lib/journal/db";
import { check, staffRoute } from "@/lib/journal/route";
import { slugify } from "@/lib/journal/slugs";

export const runtime = "nodejs";

const uuid = z.string().uuid();
const Body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("list") }),
  z.object({
    op: z.literal("save"), id: uuid.optional(), name: z.string().trim().min(1).max(120), position: z.string().trim().max(120).default(""),
    biography: z.string().trim().max(1500).default(""), profileImageId: uuid.nullable().default(null)
  }),
  z.object({ op: z.literal("delete"), id: uuid })
]);

export const POST = staffRoute(["editor", "author"], Body, async (b, s) => {
  const db = journalDb();
  const ws = s.workspaceId;
  if (b.op === "list") {
    const rows = check(await db.from("authors").select("id, name, slug, position, biography, profile_image_id, user_id, articles(count)")
      .eq("workspace_id", ws).order("name")) as unknown as Record<string, unknown>[];
    return { items: rows.map((r) => ({ ...r, articleCount: (r.articles as { count: number }[])[0]?.count ?? 0, articles: undefined })) };
  }
  if (b.op === "save") {
    if (b.id && s.role === "author") {
      // Authors may edit only their own profile.
      const own = check(await db.from("authors").select("user_id").eq("id", b.id).eq("workspace_id", ws).maybeSingle()) as { user_id: string | null } | null;
      if (!own || own.user_id !== s.userId) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    } else if (!b.id && s.role === "author") {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
    const row = { name: b.name, position: b.position, biography: b.biography, profile_image_id: b.profileImageId };
    if (b.id) {
      check(await db.from("authors").update(row).eq("id", b.id).eq("workspace_id", ws));
      return { id: b.id };
    }
    const base = slugify(b.name) || `author-${Date.now().toString(36)}`;
    const taken = new Set((check(await db.from("authors").select("slug").eq("workspace_id", ws).like("slug", `${base}%`)) as { slug: string }[]).map((a) => a.slug));
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    return { id: (check(await db.from("authors").insert({ ...row, workspace_id: ws, slug }).select("id").single()) as { id: string }).id };
  }
  if (s.role === "author") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { count } = await db.from("articles").select("id", { count: "exact", head: true }).eq("author_id", b.id);
  if (count) return NextResponse.json({ error: "in_use", count, message: "Move this author's articles to someone else first." }, { status: 409 });
  check(await db.from("authors").delete().eq("id", b.id).eq("workspace_id", ws));
  return { ok: true };
});

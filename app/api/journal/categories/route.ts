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
    op: z.literal("save"), id: uuid.optional(), name: z.string().trim().min(1).max(80), slug: z.string().trim().max(80).default(""),
    description: z.string().trim().max(500).default(""), coverId: uuid.nullable().default(null), isActive: z.boolean().default(true)
  }),
  z.object({ op: z.literal("reorder"), ids: z.array(uuid).min(1).max(100) }),
  z.object({ op: z.literal("delete"), id: uuid, moveTo: uuid.optional() })
]);

export const POST = staffRoute(["editor"], Body, async (b, s) => {
  const db = journalDb();
  const ws = s.workspaceId;
  if (b.op === "list") {
    const cats = check(await db.from("categories").select("id, name, slug, description, cover_id, is_active, display_order").eq("workspace_id", ws).order("display_order")) as { id: string }[];
    const counts = await Promise.all(cats.map(async (c) => {
      const { count } = await db.from("articles").select("id", { count: "exact", head: true }).eq("category_id", c.id).neq("status", "trash");
      return count ?? 0;
    }));
    return { items: cats.map((c, i) => ({ ...c, articleCount: counts[i] })) };
  }
  if (b.op === "save") {
    const slug = slugify(b.slug || b.name).slice(0, 80) || `pillar-${Date.now().toString(36)}`;
    const row = { workspace_id: ws, name: b.name, slug, description: b.description, cover_id: b.coverId, is_active: b.isActive };
    const res = b.id
      ? await db.from("categories").update(row).eq("id", b.id).eq("workspace_id", ws).select("id").single()
      : await db.from("categories").insert({ ...row, display_order: 100 }).select("id").single();
    if (res.error?.code === "23505") return NextResponse.json({ error: "duplicate", message: "A pillar with this name or address already exists." }, { status: 409 });
    return { id: (check(res) as { id: string }).id };
  }
  if (b.op === "reorder") {
    for (const [i, id] of b.ids.entries()) check(await db.from("categories").update({ display_order: i + 1 }).eq("id", id).eq("workspace_id", ws));
    return { ok: true };
  }
  // delete: articles must move to another pillar first
  const { count } = await db.from("articles").select("id", { count: "exact", head: true }).eq("category_id", b.id);
  if (count && !b.moveTo) return NextResponse.json({ error: "in_use", count }, { status: 409 });
  if (count && b.moveTo) {
    const target = check(await db.from("categories").select("id").eq("id", b.moveTo).eq("workspace_id", ws).maybeSingle());
    if (!target || b.moveTo === b.id) return NextResponse.json({ error: "invalid_reference", message: "Choose another pillar." }, { status: 400 });
    check(await db.from("articles").update({ category_id: b.moveTo }).eq("category_id", b.id).eq("workspace_id", ws));
  }
  check(await db.from("categories").delete().eq("id", b.id).eq("workspace_id", ws));
  await db.from("activity_log").insert({ workspace_id: ws, actor_user_id: s.userId, verb: "category.deleted", target_type: "category", target_id: b.id, metadata: { moved: count ?? 0 } });
  return { ok: true, moved: count ?? 0 };
});

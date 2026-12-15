import { z } from "zod";
import { journalDb } from "@/lib/journal/db";
import { check, staffRoute } from "@/lib/journal/route";

export const runtime = "nodejs";

const Body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("list"), q: z.string().trim().max(100).optional(), status: z.enum(["pending", "active", "unsubscribed"]).optional(), page: z.number().int().min(1).max(1000).default(1) }),
  // Removes the person's record entirely (a request to be forgotten).
  z.object({ op: z.literal("erase"), id: z.string().uuid() })
]);

export const POST = staffRoute(["editor"], Body, async (b, s) => {
  const db = journalDb();
  if (b.op === "erase") {
    check(await db.from("subscribers").delete().eq("id", b.id).eq("workspace_id", s.workspaceId));
    await db.from("activity_log").insert({ workspace_id: s.workspaceId, actor_user_id: s.userId, verb: "subscriber.erased", target_type: "subscriber", target_id: b.id });
    return { ok: true };
  }
  let q = db.from("subscribers").select("id, email, status, subscribed_at, verified_at, unsubscribed_at", { count: "exact" })
    .eq("workspace_id", s.workspaceId).order("subscribed_at", { ascending: false }).range((b.page - 1) * 50, b.page * 50 - 1);
  if (b.status) q = q.eq("status", b.status);
  if (b.q) q = q.ilike("email", `%${b.q.replace(/[%_\\]/g, " ")}%`);
  const res = await q;
  return { items: check(res), total: res.count ?? 0 };
});

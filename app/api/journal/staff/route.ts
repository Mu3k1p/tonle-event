import { NextResponse } from "next/server";
import { z } from "zod";
import { journalDb, publicDb } from "@/lib/journal/db";
import { check, staffRoute } from "@/lib/journal/route";

export const runtime = "nodejs";

const ROLES = ["admin", "editor", "author", "analyst"] as const;
const Body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("list") }),
  // Add someone who has signed in to TONLE at least once, by Telegram @username or numeric id.
  z.object({ op: z.literal("add"), who: z.string().trim().min(2).max(64), role: z.enum(ROLES) }),
  z.object({ op: z.literal("role"), userId: z.string().uuid(), role: z.enum(ROLES) }),
  z.object({ op: z.literal("remove"), userId: z.string().uuid() })
]);

export const POST = staffRoute(["admin"], Body, async (b, s) => {
  const db = journalDb();
  const ws = s.workspaceId;
  const log = (verb: string, target: string, metadata: Record<string, unknown> = {}) =>
    db.from("activity_log").insert({ workspace_id: ws, actor_user_id: s.userId, verb, target_type: "user", target_id: target, metadata });

  if (b.op === "list") {
    const staff = check(await db.from("staff").select("user_id, role, created_at").eq("workspace_id", ws).order("created_at")) as { user_id: string; role: string; created_at: string }[];
    const users = staff.length ? check(await publicDb().from("users").select("id, first_name, last_name, username, telegram_id").in("id", staff.map((x) => x.user_id))) as Record<string, unknown>[] : [];
    const byId = new Map(users.map((u) => [u.id as string, u]));
    return { items: staff.map((x) => ({ ...x, user: byId.get(x.user_id) ?? null, isMe: x.user_id === s.userId })) };
  }

  const admins = async () => (check(await db.from("staff").select("user_id").eq("workspace_id", ws).eq("role", "admin")) as { user_id: string }[]).length;

  if (b.op === "add") {
    const who = b.who.replace(/^@/, "");
    const q = /^\d+$/.test(who)
      ? publicDb().from("users").select("id").eq("telegram_id", Number(who))
      : publicDb().from("users").select("id").ilike("username", who);
    const user = check(await q.maybeSingle()) as { id: string } | null;
    if (!user) return NextResponse.json({ error: "unknown_user", message: "Ask them to open the Journal sign-in page once, then add them again." }, { status: 404 });
    const res = await db.from("staff").insert({ workspace_id: ws, user_id: user.id, role: b.role });
    if (res.error?.code === "23505") return NextResponse.json({ error: "duplicate", message: "Already on the team." }, { status: 409 });
    check(res);
    await log("staff.added", user.id, { role: b.role });
    return { ok: true };
  }

  const current = check(await db.from("staff").select("role").eq("workspace_id", ws).eq("user_id", b.userId).maybeSingle()) as { role: string } | null;
  if (!current) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const losingAdmin = current.role === "admin" && (b.op === "remove" || b.role !== "admin");
  if (losingAdmin && (await admins()) <= 1) {
    return NextResponse.json({ error: "last_admin", message: "There must always be at least one admin." }, { status: 409 });
  }
  if (b.op === "role") {
    check(await db.from("staff").update({ role: b.role }).eq("workspace_id", ws).eq("user_id", b.userId));
    await log("staff.role_changed", b.userId, { from: current.role, to: b.role });
  } else {
    check(await db.from("staff").delete().eq("workspace_id", ws).eq("user_id", b.userId));
    await log("staff.removed", b.userId, { role: current.role });
  }
  return { ok: true };
});

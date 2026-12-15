import { z } from "zod";
import { journalDb, publicDb } from "@/lib/journal/db";
import { check, staffRoute } from "@/lib/journal/route";

export const runtime = "nodejs";

export const POST = staffRoute(["editor"], z.object({ page: z.number().int().min(1).max(200).default(1) }), async ({ page }, s) => {
  const rows = check(await journalDb().from("activity_log").select("id, verb, target_type, target_id, target_label, metadata, actor_user_id, created_at")
    .eq("workspace_id", s.workspaceId).order("created_at", { ascending: false }).range((page - 1) * 50, page * 50 - 1)) as Record<string, any>[]; // eslint-disable-line @typescript-eslint/no-explicit-any
  const ids = [...new Set(rows.map((r) => r.actor_user_id).filter(Boolean))];
  const people = ids.length ? (check(await publicDb().from("users").select("id, first_name").in("id", ids)) as { id: string; first_name: string }[]) : [];
  const names = new Map(people.map((p) => [p.id, p.first_name]));
  return { items: rows.map((r) => ({ ...r, actor: r.actor_user_id ? names.get(r.actor_user_id) ?? null : null })) };
});

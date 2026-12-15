import { z } from "zod";
import { getAccess } from "@/lib/journal/dashboard-db";
import { journalDb, publicDb } from "@/lib/journal/db";
import { check, staffRoute } from "@/lib/journal/route";
import { canViewDraft, JournalForbidden } from "@/lib/journal/workflow";

export const runtime = "nodejs";

export const POST = staffRoute(["editor", "author"], z.object({ articleId: z.string().uuid() }), async ({ articleId }, session) => {
  const access = await getAccess(session.workspaceId, articleId);
  if (!access) throw new Error("not_found: article");
  if (!canViewDraft(session.role, access, session.userId)) throw new JournalForbidden();
  const rows = check(await journalDb().from("article_revisions").select("id, note, created_at, snapshot, edited_by")
    .eq("article_id", articleId).order("created_at", { ascending: false }).limit(50)) as
    { id: string; note: string; created_at: string; snapshot: Record<string, unknown>; edited_by: string | null }[];
  const ids = [...new Set(rows.map((r) => r.edited_by).filter((x): x is string => Boolean(x)))];
  const people = ids.length ? (check(await publicDb().from("users").select("id, first_name").in("id", ids)) as { id: string; first_name: string }[]) : [];
  const names = new Map(people.map((p) => [p.id, p.first_name]));
  return { items: rows.map((r) => ({ id: r.id, note: r.note, createdAt: r.created_at, editor: r.edited_by ? names.get(r.edited_by) ?? null : null, snapshot: r.snapshot })) };
});

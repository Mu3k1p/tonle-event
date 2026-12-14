import { getAccess } from "@/lib/journal/dashboard-db";
import { journalDb } from "@/lib/journal/db";
import { check, staffRoute } from "@/lib/journal/route";
import { ActionBody } from "@/lib/journal/schemas";
import { assertAllowed } from "@/lib/journal/workflow";

export const runtime = "nodejs";

export const POST = staffRoute(["editor", "author"], ActionBody, async (b, session) => {
  const access = await getAccess(session.workspaceId, b.articleId);
  if (!access) throw new Error("not_found: article");
  assertAllowed(session.role, b.action, access, session.userId);
  const row = check(await journalDb().rpc("apply_action", {
    p_article: b.articleId, p_action: b.action, p_actor: session.userId, p_when: b.when ?? null
  })) as { status: string; published_at: string | null };
  return { status: b.action === "delete_permanently" ? "deleted" : row.status, publishedAt: row.published_at };
});

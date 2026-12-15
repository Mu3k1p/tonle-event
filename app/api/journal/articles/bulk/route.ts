import { NextResponse } from "next/server";
import { errorFor } from "@/lib/journal/article-save";
import { getAccess } from "@/lib/journal/dashboard-db";
import { journalDb } from "@/lib/journal/db";
import { staffRoute } from "@/lib/journal/route";
import { BulkBody } from "@/lib/journal/schemas";
import { assertAllowed } from "@/lib/journal/workflow";

export const runtime = "nodejs";

// Applies one action to many articles and reports each result, so an author's
// bulk request does what it may and lists what it could not.
export const POST = staffRoute(["editor", "author"], BulkBody, async (b, session) => {
  if (b.action === "delete_permanently" && !b.confirmPermanent) {
    return NextResponse.json({ error: "confirm_required" }, { status: 400 });
  }
  const results: { id: string; ok: boolean; error?: string; missing?: string[] }[] = [];
  for (const id of b.ids) {
    try {
      const access = await getAccess(session.workspaceId, id);
      if (!access) throw new Error("not_found: article");
      assertAllowed(session.role, b.action, access, session.userId);
      const { error } = await journalDb().rpc("apply_action", { p_article: id, p_action: b.action, p_actor: session.userId, p_when: null });
      if (error) throw new Error(error.message);
      results.push({ id, ok: true });
    } catch (e) {
      const a = errorFor(e);
      results.push({ id, ok: false, error: a.body.error, missing: a.body.missing });
    }
  }
  return { done: results.filter((r) => r.ok).length, refused: results.filter((r) => !r.ok).length, results };
});

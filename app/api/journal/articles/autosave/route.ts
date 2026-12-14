import { getAccess } from "@/lib/journal/dashboard-db";
import { journalDb } from "@/lib/journal/db";
import { check, staffRoute } from "@/lib/journal/route";
import { AutosaveBody } from "@/lib/journal/schemas";
import { canEdit, JournalForbidden } from "@/lib/journal/workflow";

export const runtime = "nodejs";

// A private draft copy per person and article. It never touches the live article.
export const POST = staffRoute(["editor", "author"], AutosaveBody, async (b, session) => {
  const access = await getAccess(session.workspaceId, b.articleId);
  if (!access) throw new Error("not_found: article");
  if (!canEdit(session.role, access, session.userId)) throw new JournalForbidden();
  const db = journalDb();
  if (b.discard) {
    check(await db.from("article_autosaves").delete().eq("article_id", b.articleId).eq("user_id", session.userId));
    return { ok: true };
  }
  const savedAt = new Date().toISOString();
  check(await db.from("article_autosaves").upsert({
    workspace_id: session.workspaceId, article_id: b.articleId, user_id: session.userId,
    payload: { title: b.title, excerpt: b.excerpt, content: b.content }, saved_at: savedAt
  }, { onConflict: "article_id,user_id" }));
  return { ok: true, savedAt };
});

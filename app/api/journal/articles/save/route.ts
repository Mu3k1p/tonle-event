import { NextResponse } from "next/server";
import { buildSavePayload } from "@/lib/journal/article-save";
import { ensureMyAuthor, getAccess } from "@/lib/journal/dashboard-db";
import { journalDb } from "@/lib/journal/db";
import { validateContent } from "@/lib/journal/render";
import { check, staffRoute } from "@/lib/journal/route";
import { ArticleSaveBody } from "@/lib/journal/schemas";
import { canEdit, JournalForbidden } from "@/lib/journal/workflow";

export const runtime = "nodejs";

export const POST = staffRoute(["editor", "author"], ArticleSaveBody, async (b, session) => {
  const problems = validateContent(b.content);
  if (problems.length) return NextResponse.json({ error: "invalid_content", messages: problems }, { status: 400 });

  const isAuthor = session.role === "author";
  let placement: { isFeatured: boolean; isSelected: boolean; selectedOrder: number } | undefined;
  if (b.articleId) {
    const access = await getAccess(session.workspaceId, b.articleId);
    if (!access) throw new Error("not_found: article");
    if (!canEdit(session.role, access, session.userId)) throw new JournalForbidden();
    // Homepage placement is an editor's decision; authors keep whatever is set.
    if (isAuthor) placement = { isFeatured: access.isFeatured, isSelected: access.isSelected, selectedOrder: access.selectedOrder };
  } else if (isAuthor) {
    placement = { isFeatured: false, isSelected: false, selectedOrder: 0 };
  }
  // Authors always write as themselves; editors may credit any author.
  const authorId = isAuthor || !b.authorId ? await ensureMyAuthor(session.workspaceId, session.userId) : b.authorId;

  const payload = buildSavePayload(b, { authorId, placement, fallbackId: b.articleId ?? crypto.randomUUID() });
  const id = check(await journalDb().rpc("save_article", { p_workspace: session.workspaceId, p_actor: session.userId, p: payload })) as string;
  const saved = check(await journalDb().from("articles").select("slug, status, updated_at").eq("id", id).single()) as { slug: string; status: string; updated_at: string };
  return { articleId: id, slug: saved.slug, status: saved.status, updatedAt: saved.updated_at };
});

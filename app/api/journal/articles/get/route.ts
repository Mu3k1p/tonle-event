import { z } from "zod";
import { editorOptions, getEditable } from "@/lib/journal/dashboard-db";
import { staffRoute } from "@/lib/journal/route";
import { availableActions, canEdit } from "@/lib/journal/workflow";

export const runtime = "nodejs";

export const POST = staffRoute(["editor", "author"], z.object({ articleId: z.string().uuid() }), async ({ articleId }, session) => {
  const data = await getEditable(session, articleId);
  if (!data) throw new Error("not_found: article");
  return {
    ...data,
    canEdit: canEdit(session.role, data.access, session.userId),
    actions: availableActions(session.role, data.access, session.userId).map((a) => ({ name: a.name, danger: Boolean(a.danger) })),
    options: await editorOptions(session.workspaceId)
  };
});

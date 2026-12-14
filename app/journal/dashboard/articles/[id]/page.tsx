import { notFound } from "next/navigation";
import { ArticleEditor, type EditorArticle } from "@/components/journal/dashboard/ArticleEditor";
import { editorOptions, getEditable } from "@/lib/journal/dashboard-db";
import { requirePageRole } from "@/lib/journal/page-guard";
import { availableActions, canEdit, JournalForbidden } from "@/lib/journal/workflow";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit article" };

export default async function EditArticle({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const session = await requirePageRole("editor", "author");
  let data: Awaited<ReturnType<typeof getEditable>>;
  try {
    data = await getEditable(session, id);
  } catch (e) {
    if (e instanceof JournalForbidden) notFound();
    throw e;
  }
  if (!data) notFound();
  return (
    <ArticleEditor
      role={session.role}
      initial={data.article as unknown as EditorArticle}
      canEdit={canEdit(session.role, data.access, session.userId)}
      actions={availableActions(session.role, data.access, session.userId).map((a) => ({ name: a.name, danger: Boolean(a.danger) }))}
      options={await editorOptions(session.workspaceId)}
      media={data.media}
      autosave={data.autosave as never}
    />
  );
}

import { ArticleList } from "@/components/journal/dashboard/ArticleList";
import { editorOptions } from "@/lib/journal/dashboard-db";
import { requirePageRole } from "@/lib/journal/page-guard";

export const dynamic = "force-dynamic";

export default async function ArticlesPage() {
  const session = await requirePageRole("editor", "author");
  const { categories } = await editorOptions(session.workspaceId);
  return <ArticleList role={session.role} categories={categories.map((c) => ({ id: c.id, name: c.name }))} />;
}

import { redirect } from "next/navigation";
import { ArticleEditor } from "@/components/journal/dashboard/ArticleEditor";
import { editorOptions } from "@/lib/journal/dashboard-db";
import { requirePageRole } from "@/lib/journal/page-guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "New article" };

export default async function NewArticle() {
  const session = await requirePageRole("editor", "author");
  if (session.role === "analyst") redirect("/journal/dashboard");
  const options = await editorOptions(session.workspaceId);
  const firstActive = options.categories.find((c) => c.is_active) ?? options.categories[0];
  return (
    <ArticleEditor
      role={session.role}
      canEdit
      actions={[]}
      options={options}
      media={{ cover: null, social: null }}
      autosave={null}
      initial={{
        articleId: null, title: "", slug: "", excerpt: "", articleType: "standard", language: "km", categoryId: firstActive?.id ?? "",
        authorId: null, content: { blocks: [] }, tags: [], coverId: null, coverAlt: "", coverCaption: "", gallery: [], references: [],
        isFeatured: false, isSelected: false, selectedOrder: 0, projectClient: "", projectClientApproved: false, projectIndustry: "",
        projectYear: null, projectDeliverables: "", seoTitle: "", seoDescription: "", canonicalUrl: "", socialImageId: null, allowIndexing: true
      }}
    />
  );
}

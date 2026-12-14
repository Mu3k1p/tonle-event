import { Tags } from "@/components/journal/dashboard/Tags";
import { requirePageRole } from "@/lib/journal/page-guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tags" };

export default async function TagsPage() {
  await requirePageRole("editor");
  return <Tags />;
}

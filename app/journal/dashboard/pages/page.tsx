import { PagesEditor } from "@/components/journal/dashboard/PagesEditor";
import { requirePageRole } from "@/lib/journal/page-guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pages" };

export default async function Page() {
  await requirePageRole("editor");
  return <PagesEditor />;
}

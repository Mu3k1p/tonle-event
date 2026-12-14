import { Activity } from "@/components/journal/dashboard/Activity";
import { requirePageRole } from "@/lib/journal/page-guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Activity" };

export default async function Page() {
  await requirePageRole("editor");
  return <Activity />;
}

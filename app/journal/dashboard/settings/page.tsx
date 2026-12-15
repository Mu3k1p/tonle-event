import { Settings } from "@/components/journal/dashboard/Settings";
import { requirePageRole } from "@/lib/journal/page-guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

export default async function Page() {
  await requirePageRole("admin");
  return <Settings />;
}

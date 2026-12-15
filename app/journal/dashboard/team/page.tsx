import { Team } from "@/components/journal/dashboard/Team";
import { requirePageRole } from "@/lib/journal/page-guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Team" };

export default async function Page() {
  await requirePageRole("admin");
  return <Team />;
}

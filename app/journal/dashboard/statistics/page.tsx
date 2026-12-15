import { Statistics } from "@/components/journal/dashboard/Statistics";
import { requirePageRole } from "@/lib/journal/page-guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Statistics" };

export default async function StatisticsPage() {
  await requirePageRole("editor", "analyst");
  return <Statistics />;
}

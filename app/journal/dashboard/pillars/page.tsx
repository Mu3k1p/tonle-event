import { Pillars } from "@/components/journal/dashboard/Pillars";
import { requirePageRole } from "@/lib/journal/page-guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pillars" };

export default async function PillarsPage() {
  await requirePageRole("editor");
  return <Pillars />;
}

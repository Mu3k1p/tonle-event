import { Authors } from "@/components/journal/dashboard/Authors";
import { requirePageRole } from "@/lib/journal/page-guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Authors" };

export default async function AuthorsPage() {
  const session = await requirePageRole("editor", "author");
  return <Authors role={session.role} userId={session.userId} />;
}

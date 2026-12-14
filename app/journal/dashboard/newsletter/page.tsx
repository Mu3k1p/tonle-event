import { Newsletter } from "@/components/journal/dashboard/Newsletter";
import { requirePageRole } from "@/lib/journal/page-guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Newsletter" };

export default async function NewsletterPage() {
  await requirePageRole("editor");
  return <Newsletter />;
}

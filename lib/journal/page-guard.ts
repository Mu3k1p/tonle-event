// For dashboard pages: send people without the right role back to the overview.
import { redirect } from "next/navigation";
import { getJournalSession, roleAllows } from "@/lib/journal/session";
import type { JournalRole } from "@/lib/journal/workflow";

export async function requirePageRole(...roles: JournalRole[]) {
  const session = await getJournalSession();
  if (!session) redirect("/journal/login");
  if (!roleAllows(session.role, roles)) redirect("/journal/dashboard");
  return session;
}

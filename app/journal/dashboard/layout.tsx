import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Shell } from "@/components/journal/dashboard/Shell";
import { publicDb } from "@/lib/journal/db";
import { getJournalSession } from "@/lib/journal/session";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s | Dashboard" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const session = await getJournalSession();
  if (!session) redirect("/journal/login");
  const { data } = await publicDb().from("users").select("first_name, last_name").eq("id", session.userId).maybeSingle();
  const name = [data?.first_name, data?.last_name].filter(Boolean).join(" ") || "TONLE";
  return <Shell role={session.role} name={name}>{children}</Shell>;
}

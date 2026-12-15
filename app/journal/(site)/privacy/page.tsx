import type { Metadata } from "next";
import { StaticPage } from "@/components/journal/list/StaticPage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Privacy policy", alternates: { canonical: "/journal/privacy" } };

export default function PrivacyPage() {
  return <StaticPage slug="privacy" />;
}

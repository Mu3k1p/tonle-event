import type { Metadata } from "next";
import { StaticPage } from "@/components/journal/list/StaticPage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "About", alternates: { canonical: "/journal/about" } };

export default function AboutPage() {
  return <StaticPage slug="about" />;
}

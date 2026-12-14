import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./journal.css";

export const metadata: Metadata = {
  title: { default: "TONLE JOURNAL", template: "%s | TONLE JOURNAL" },
  description: "Ideas, perspectives and creative work from TONLE."
};

// The app shell blocks pinch zoom; long-form reading needs it back.
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 5 };

export default function JournalLayout({ children }: { children: ReactNode }) {
  return children;
}

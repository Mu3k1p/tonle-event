import type { ReactNode } from "react";

// Re-mounts on every navigation, so each page arrives with one quick rise.
export default function SiteTemplate({ children }: { children: ReactNode }) {
  return <div className="jn-page">{children}</div>;
}

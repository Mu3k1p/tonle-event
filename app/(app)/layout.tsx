import type { ReactNode } from "react";
import { ToastProvider } from "@/components/ui";

export default function AppLayout({ children }: { children: ReactNode }) {
  return <ToastProvider>{children}</ToastProvider>;
}

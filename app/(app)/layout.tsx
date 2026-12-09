import type { ReactNode } from "react";
import { ToastProvider } from "@/components/ui";
import { WorkspaceProvider } from "@/lib/workspaces/provider";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <WorkspaceProvider>{children}</WorkspaceProvider>
    </ToastProvider>
  );
}

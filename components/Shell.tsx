import type { ReactNode } from "react";
import { TopBar } from "./TopBar";
import { BottomTabBar } from "./BottomTabBar";
import type { SyncState } from "./SyncChip";

export function Shell({
  title,
  sync,
  children,
  showTabs = true
}: {
  title: string;
  sync?: SyncState;
  children: ReactNode;
  showTabs?: boolean;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar title={title} sync={sync} />
      <main className="mx-auto flex w-full max-w-screen-sm flex-1 flex-col gap-4 px-4 py-4">
        {children}
      </main>
      {showTabs && <BottomTabBar />}
    </div>
  );
}

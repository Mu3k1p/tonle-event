import { LanguageToggle } from "./LanguageToggle";
import { SyncChip, type SyncState } from "./SyncChip";

export function TopBar({
  title,
  sync = "synced"
}: {
  title: string;
  sync?: SyncState;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-stone bg-ivory/90 backdrop-blur">
      <div className="mx-auto flex max-w-screen-sm items-center justify-between gap-2 px-4 py-3">
        <h1 className="truncate text-base font-semibold text-forest">{title}</h1>
        <div className="flex items-center gap-2">
          <SyncChip state={sync} />
          <LanguageToggle />
        </div>
      </div>
    </header>
  );
}

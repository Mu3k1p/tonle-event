import type { ReactNode } from "react";

// Every list that can be empty gets one of these. Follows the rule:
// never a blank state; every empty screen says what to do next.
export function EmptyState({
  title,
  body,
  action
}: {
  title: ReactNode;
  body?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-card border border-dashed border-stone bg-ivory p-5">
      <h3 className="text-base font-semibold text-forest">{title}</h3>
      {body && <p className="text-sm text-obsidian/70">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

import type { ReactNode } from "react";
import { useId } from "react";

type Props = {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  optional?: boolean;
  children: (ids: { id: string; describedBy: string | undefined; invalid: boolean }) => ReactNode;
};

// Wrap an input, textarea, or select with a label, hint and error.
// Pass the ids down to the control so screen readers match them up.
export function FormField({ label, hint, error, optional, children }: Props) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-err` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  const invalid = Boolean(error);
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-obsidian">
        {label}
        {optional && (
          <span className="ml-1 font-normal text-obsidian/50">(optional)</span>
        )}
      </label>
      {children({ id, describedBy, invalid })}
      {hint && !error && (
        <p id={hintId} className="text-xs text-obsidian/60">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-xs text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

"use client";

import { useEffect, type ReactNode } from "react";
import { Button } from "@/components/Button";

// Bottom sheet for destructive confirms. Replaces window.confirm, which
// cannot be styled and is unreliable on Telegram's in-app WebView.
export function ConfirmSheet({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel,
  danger = false,
  busy = false,
  onConfirm,
  onCancel
}: {
  open: boolean;
  title: ReactNode;
  body?: ReactNode;
  confirmLabel: ReactNode;
  cancelLabel: ReactNode;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  // Lock body scroll while the sheet is open.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center">
      <div
        className="absolute inset-0 bg-obsidian/40"
        onClick={onCancel}
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-md rounded-t-card bg-ivory p-5 shadow-e3 sm:rounded-card"
      >
        <h2 className="text-lg font-semibold text-forest">{title}</h2>
        {body && <p className="mt-2 text-sm text-obsidian/80">{body}</p>}
        <div className="mt-4 flex gap-2">
          <Button
            onClick={onConfirm}
            disabled={busy}
            className={danger ? "bg-danger hover:bg-danger/90" : ""}
          >
            {busy ? "…" : confirmLabel}
          </Button>
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect } from "react";

// Counts a read once the reader has stayed a few seconds.
export function ViewBeacon({ articleId }: { articleId: string }) {
  useEffect(() => {
    const t = window.setTimeout(() => {
      const body = JSON.stringify({ articleId, referrer: document.referrer });
      if (!navigator.sendBeacon?.("/api/journal/views/record", new Blob([body], { type: "application/json" }))) {
        void fetch("/api/journal/views/record", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true });
      }
    }, 4000);
    return () => window.clearTimeout(t);
  }, [articleId]);
  return null;
}

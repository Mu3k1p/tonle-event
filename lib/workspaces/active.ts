"use client";

// The last workspace the caller picked. Pages read this and send it in
// request bodies so the server opens the same one every time, instead
// of silently serving whichever membership is newest.

const KEY = "tonle_active_ws";

export function getActiveWorkspaceId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setActiveWorkspaceId(id: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (id) window.localStorage.setItem(KEY, id);
    else window.localStorage.removeItem(KEY);
  } catch {}
}

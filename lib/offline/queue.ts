"use client";

// Minimal offline queue. Writes an entry to localStorage, then tries to
// POST it. On failure (network, 5xx) the entry stays and is drained when
// the page regains connectivity. Each entry carries an idempotency key
// so a replay creates no duplicate rows server-side.

import { getActiveWorkspaceId } from "@/lib/workspaces/active";

const STORAGE_KEY = "tonle.offline.queue.v1";

export type PendingWrite = {
  id: string;
  path: string;
  body: Record<string, unknown>;
  idempotencyKey: string;
  createdAt: number;
  retries: number;
};

type Listener = (items: PendingWrite[]) => void;
const listeners = new Set<Listener>();

function notify() {
  const items = read();
  for (const l of listeners) l(items);
}

export function onQueueChange(fn: Listener): () => void {
  listeners.add(fn);
  if (typeof window !== "undefined") fn(read());
  return () => {
    listeners.delete(fn);
  };
}

function read(): PendingWrite[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PendingWrite[]) : [];
  } catch {
    return [];
  }
}

function write(items: PendingWrite[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  notify();
}

export function queueSize(): number {
  return read().length;
}

function newId(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function enqueue(
  path: string,
  body: Record<string, unknown>
): Promise<{ ok: boolean; response?: Response; replayed: boolean }> {
  const idempotencyKey = newId();
  const workspaceId = getActiveWorkspaceId();
  // Stamp the workspace at enqueue time so a queued write always targets
  // the group the user had open, even if they switch before it drains.
  const payload = workspaceId
    ? { ...body, idempotencyKey, workspaceId }
    : { ...body, idempotencyKey };
  const entry: PendingWrite = {
    id: idempotencyKey,
    path,
    body: payload,
    idempotencyKey,
    createdAt: Date.now(),
    retries: 0
  };

  // Try once online. If it fails, queue it.
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(entry.body)
    });
    if (res.ok) return { ok: true, response: res, replayed: false };
    if (res.status >= 400 && res.status < 500) {
      return { ok: false, response: res, replayed: false };
    }
    throw new Error(`transient ${res.status}`);
  } catch {
    const items = read();
    items.push(entry);
    write(items);
    return { ok: false, replayed: false };
  }
}

let draining: Promise<void> | null = null;

export async function drain(): Promise<void> {
  if (draining) return draining;
  draining = (async () => {
    const items = read();
    if (items.length === 0) return;
    const kept: PendingWrite[] = [];
    for (const item of items) {
      try {
        const res = await fetch(item.path, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(item.body)
        });
        if (!res.ok && res.status >= 500) throw new Error(`transient ${res.status}`);
        // 4xx: drop it (permanent). 2xx: drop it. Both remove the entry.
      } catch {
        kept.push({ ...item, retries: item.retries + 1 });
      }
    }
    write(kept);
  })();
  try {
    await draining;
  } finally {
    draining = null;
  }
}

let onlineWired = false;

export function wireOnlineDrain() {
  if (typeof window === "undefined" || onlineWired) return;
  onlineWired = true;
  window.addEventListener("online", () => void drain());
  if (navigator.onLine) void drain();
}

// Phase 2 stub. Local queue for writes from the phone, drained when online.
// Each queued op carries an idempotency key so the server can dedupe retries.

export type QueuedOp = {
  id: string;
  kind: string;
  payload: unknown;
  createdAt: number;
};

const KEY = "tonle_offline_queue_v1";

function read(): QueuedOp[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as QueuedOp[]) : [];
  } catch {
    return [];
  }
}

function write(ops: QueuedOp[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(ops));
}

export function enqueue(kind: string, payload: unknown): QueuedOp {
  const op: QueuedOp = {
    id: crypto.randomUUID(),
    kind,
    payload,
    createdAt: Date.now()
  };
  write([...read(), op]);
  return op;
}

export function peek(): QueuedOp[] {
  return read();
}

export function remove(id: string) {
  write(read().filter((op) => op.id !== id));
}

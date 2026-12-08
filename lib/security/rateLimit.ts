// In-memory sliding-window rate limiter. Lives for the lifetime of the
// serverless instance, so a hot instance keeps counting and a cold start
// resets: good enough to blunt a burst, not a substitute for Upstash.
// shortcut: in-memory only, swap for Upstash when traffic warrants it.

type Bucket = { timestamps: number[] };

const buckets = new Map<string, Bucket>();
const MAX_KEYS = 5000;

export type RateLimit = {
  // Readable id used to compose the key, e.g. "stops:create".
  name: string;
  // Max events in the window.
  limit: number;
  // Window length in milliseconds.
  windowMs: number;
};

export function checkRateLimit(subject: string, rl: RateLimit): {
  ok: boolean;
  retryAfterMs: number;
} {
  const key = `${rl.name}:${subject}`;
  const now = Date.now();
  const bucket = buckets.get(key) ?? { timestamps: [] };
  // Drop timestamps outside the window.
  const cutoff = now - rl.windowMs;
  while (bucket.timestamps.length && bucket.timestamps[0] < cutoff) {
    bucket.timestamps.shift();
  }
  if (bucket.timestamps.length >= rl.limit) {
    buckets.set(key, bucket);
    const retryAfterMs = bucket.timestamps[0] + rl.windowMs - now;
    return { ok: false, retryAfterMs: Math.max(1, retryAfterMs) };
  }
  bucket.timestamps.push(now);
  buckets.set(key, bucket);
  // Keep the map from growing without bound.
  if (buckets.size > MAX_KEYS) {
    const firstKey = buckets.keys().next().value;
    if (firstKey) buckets.delete(firstKey);
  }
  return { ok: true, retryAfterMs: 0 };
}

export const LIMITS = {
  joinCode: { name: "workspaces:join", limit: 10, windowMs: 60_000 },
  createWorkspace: { name: "workspaces:create", limit: 5, windowMs: 60_000 },
  rotateCode: { name: "workspaces:rotateCode", limit: 10, windowMs: 60_000 },
  writeWrite: { name: "write", limit: 60, windowMs: 60_000 }
} satisfies Record<string, RateLimit>;

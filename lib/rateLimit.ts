// Simple in-memory limiter for routes that cost money or do heavy work.
// Per server instance only (it resets on redeploy), which is enough to stop
// casual abuse without adding a paid service. Limits per IP are kept generous
// because a whole university or office can share one address.

type Entry = { count: number; resetAt: number };
const buckets = new Map<string, Entry>();

/** Counts one hit for `key`. Returns true while it's within `max` per `windowMs`. */
export function allow(key: string, max: number, windowMs: number, now = Date.now()): boolean {
  if (buckets.size > 5000) {
    for (const [k, v] of Array.from(buckets.entries())) if (v.resetAt <= now) buckets.delete(k);
  }
  const e = buckets.get(key);
  if (!e || e.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  e.count += 1;
  return e.count <= max;
}

export function clientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown"
  );
}

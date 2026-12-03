/**
 * Small, bounded, in-memory, fixed-window limiter keyed per client. Like the
 * route's existing global window it is PER SERVER INSTANCE (not distributed):
 * it stops one client from draining a warm instance's whole AI budget, so a
 * single abuser can't lock everyone else out. Keys live only in memory for one
 * window and are never logged or sent anywhere. Pure aside from the injected clock.
 */
export interface PerClientLimiter {
  /** Records one request for `key`; true when that client is over its limit. */
  readonly isLimited: (key: string) => boolean;
}

export function createPerClientLimiter({
  limit,
  windowMs,
  maxClients,
  now = Date.now,
}: {
  readonly limit: number;
  readonly windowMs: number;
  readonly maxClients: number;
  readonly now?: () => number;
}): PerClientLimiter {
  const windows = new Map<string, { startedAt: number; count: number }>();

  return {
    isLimited(key) {
      const time = now();
      const current = windows.get(key);
      if (!current || time - current.startedAt >= windowMs) {
        if (!current && windows.size >= maxClients) {
          const oldest = windows.keys().next().value;
          if (oldest !== undefined) windows.delete(oldest);
        }
        windows.delete(key);
        windows.set(key, { startedAt: time, count: 1 });
        return false;
      }
      current.count += 1;
      return current.count > limit;
    },
  };
}

/** First hop of `x-forwarded-for` (set by Vercel's edge, not trusted from the client elsewhere), else a shared bucket. */
export function clientKeyFromHeaders(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip")?.trim() || "unknown";
}

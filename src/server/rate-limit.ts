// Tiny in-memory rate limiter for the secret unlock endpoints.
//
// The previous implementation kept a single process-wide counter, so one
// attacker guessing codes would lock out every other account — and a
// successful unlock anywhere reset the shared budget. This keys attempts by
// the caller (account id) instead, so each account has its own budget.

type Bucket = { count: number; resetAt: number };

export type RateLimiter = {
  /** Records one attempt for `key`; throws once the budget is exceeded. */
  consume: (key: string, now?: number) => void;
  /** Clears the budget for `key` (call after a success). */
  reset: (key: string) => void;
};

export function createRateLimiter(maxAttempts: number, windowMs: number): RateLimiter {
  const buckets = new Map<string, Bucket>();
  let lastSweep = 0;

  // Drop expired buckets occasionally so the map cannot grow without bound.
  function sweep(now: number): void {
    if (now - lastSweep < windowMs) return;
    lastSweep = now;
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }

  return {
    consume(key, now = Date.now()) {
      sweep(now);
      const existing = buckets.get(key);
      const bucket =
        !existing || existing.resetAt <= now ? { count: 0, resetAt: now + windowMs } : existing;
      bucket.count += 1;
      buckets.set(key, bucket);
      if (bucket.count > maxAttempts) {
        throw new Error("Too many attempts — try again in a few minutes");
      }
    },
    reset(key) {
      buckets.delete(key);
    },
  };
}

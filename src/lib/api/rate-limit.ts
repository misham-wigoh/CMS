interface Bucket {
  count: number;
  resetAt: number;
}

const globalStore = globalThis as unknown as { __ledgerRateLimits?: Map<string, Bucket> };
if (!globalStore.__ledgerRateLimits) globalStore.__ledgerRateLimits = new Map();
const buckets = globalStore.__ledgerRateLimits;

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

/**
 * In-memory token bucket. Adequate for a single Node instance and local dev.
 * For multi-region production, back this with Redis/Upstash and a shared clock
 * (documented in docs/ARCHITECTURE.md §14).
 */
export function checkRateLimit(identifier: string, limit: number, windowMs = 60_000): RateLimitResult {
  const now = Date.now();
  let bucket = buckets.get(identifier);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(identifier, bucket);
  }
  bucket.count += 1;

  if (buckets.size > 10_000) {
    for (const [key, value] of buckets) {
      if (value.resetAt <= now) buckets.delete(key);
    }
  }

  const remaining = Math.max(0, limit - bucket.count);
  return {
    allowed: bucket.count <= limit,
    limit,
    remaining,
    resetAt: bucket.resetAt,
    retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  };
}

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
    ...(result.allowed ? {} : { "Retry-After": String(result.retryAfterSeconds) }),
  };
}

export function rateLimitExceeded(result: RateLimitResult): Response {
  const error = {
    code: "RATE_LIMITED" as const,
    message: "Too many requests. Try again shortly.",
  };
  return Response.json(
    { error },
    { status: 429, headers: rateLimitHeaders(result) },
  );
}

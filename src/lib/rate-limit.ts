// shortcut: per-instance sliding window; upgrade to Upstash Redis if enforcing strict global quotas across multiple regions.
const buckets = new Map<string, number[]>();
const MAX_BUCKETS = 5000;

export function getClientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip')?.trim() || 'local';
}

function evictStaleBuckets(cutoff: number) {
  for (const [k, timestamps] of buckets) {
    const active = timestamps.filter((t) => t > cutoff);
    if (active.length === 0) buckets.delete(k);
    else buckets.set(k, active);
  }
  if (buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey !== undefined) buckets.delete(oldestKey);
  }
}

export function checkRateLimit(key: string, limit: number, windowMs = 60_000) {
  const now = Date.now();
  const cutoff = now - windowMs;
  const recent = (buckets.get(key) ?? []).filter((t) => t > cutoff);

  if (recent.length >= limit) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, recent);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  if (buckets.size >= MAX_BUCKETS) evictStaleBuckets(cutoff);
  recent.push(now);
  buckets.set(key, recent);
  return { allowed: true, remaining: limit - recent.length, retryAfterSec: 0 };
}

export function rateLimitJsonResponse(retryAfterSec: number, message?: string) {
  return Response.json(
    {
      error_code: 'RATE_LIMITED',
      error: message ?? `Too many requests. Try again in ${retryAfterSec}s.`,
      retry_after_seconds: retryAfterSec,
    },
    {
      status: 429,
      headers: {
        'Retry-After': String(retryAfterSec),
        'X-RateLimit-Remaining': '0',
      },
    },
  );
}

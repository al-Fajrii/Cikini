import { AppHttpError } from './http.ts';

type Bucket = {
  count: number;
  expiresAt: number;
};

const buckets = new Map<string, Bucket>();

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  nowMs: number = Date.now()
): { remaining: number; resetAt: number } {
  const existing = buckets.get(key);

  if (!existing || existing.expiresAt <= nowMs) {
    const expiresAt = nowMs + windowMs;
    buckets.set(key, { count: 1, expiresAt });
    return { remaining: Math.max(0, limit - 1), resetAt: expiresAt };
  }

  if (existing.count >= limit) {
    throw new AppHttpError(
      429,
      'RATE_LIMITED',
      'Terlalu banyak permintaan. Tunggu beberapa saat sebelum mencoba lagi.'
    );
  }

  existing.count += 1;
  return { remaining: Math.max(0, limit - existing.count), resetAt: existing.expiresAt };
}

export function resetRateLimits(): void {
  buckets.clear();
}

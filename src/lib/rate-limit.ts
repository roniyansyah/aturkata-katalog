import { NextRequest, NextResponse } from "next/server";

interface Bucket {
  timestamps: number[];
}

const store = new Map<string, Bucket>();
let lastCleanupAt = Date.now();

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0].trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local";
}

function cleanupStaleEntries(now: number, maxWindowMs: number) {
  if (now - lastCleanupAt < 60_000) return;
  lastCleanupAt = now;
  const cutoff = now - Math.max(maxWindowMs, 5 * 60_000);
  for (const [key, bucket] of store.entries()) {
    const recent = bucket.timestamps.filter((t) => t > cutoff);
    if (recent.length === 0) {
      store.delete(key);
    } else {
      bucket.timestamps = recent;
    }
  }
}

/**
 * Sliding-window in-memory rate limiter for public API routes.
 * Returns a 429 NextResponse when exceeded, or null when allowed.
 */
export function enforceRateLimit(
  req: NextRequest,
  scope: string,
  options: { limit: number; windowMs: number; identifier?: string }
): NextResponse | null {
  const now = Date.now();
  cleanupStaleEntries(now, options.windowMs);

  const id = options.identifier || getClientIp(req);
  const key = `${scope}:${id}`;
  const cutoff = now - options.windowMs;
  const bucket = store.get(key) || { timestamps: [] };
  const recent = bucket.timestamps.filter((t) => t > cutoff);

  if (recent.length >= options.limit) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldest + options.windowMs - now) / 1000)
    );
    return NextResponse.json(
      {
        error: `Terlalu banyak percobaan. Silakan coba lagi dalam ${retryAfterSec} detik.`,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfterSec),
        },
      }
    );
  }

  recent.push(now);
  bucket.timestamps = recent;
  store.set(key, bucket);
  return null;
}

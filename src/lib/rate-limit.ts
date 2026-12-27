import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export interface RateLimitConfig {
  /** Unique bucket prefix (e.g., "auth-signin", "media-upload") */
  namespace: string;
  /** Maximum requests allowed within the window */
  max: number;
  /** Window duration in seconds */
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
  backend: "upstash" | "postgres" | "memory";
}

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, MemoryBucket>();
const MAX_MEMORY_BUCKETS = 10_000;

function pruneExpiredMemoryBuckets(now: number) {
  if (memoryBuckets.size < MAX_MEMORY_BUCKETS) return;
  for (const [k, v] of memoryBuckets.entries()) {
    if (v.resetAt <= now) memoryBuckets.delete(k);
  }
}

/**
 * Extract a trusted client identifier without trusting arbitrary spoofable
 * client-supplied X-Forwarded-For values.
 * Priority: authenticated userId > Vercel edge IP > x-real-ip > rightmost proxy hop.
 */
export function getTrustedRateLimitKey(
  req: Request,
  userId?: string | null
): string {
  if (userId) return `user:${userId}`;
  const vercelIp = req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercelIp) return `ip:${vercelIp}`;
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return `ip:${realIp}`;
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length > 0) return `ip:${parts[parts.length - 1]}`;
  }
  return "ip:unknown";
}

async function checkUpstashRateLimit(
  key: string,
  config: RateLimitConfig
): Promise<RateLimitResult | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", key],
        ["EXPIRE", key, String(config.windowSeconds), "NX"],
        ["TTL", key],
      ]),
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ result?: number }>;
    const count = Number(data?.[0]?.result ?? 1);
    const ttl = Math.max(1, Number(data?.[2]?.result ?? config.windowSeconds));
    const allowed = count <= config.max;
    return {
      allowed,
      limit: config.max,
      remaining: Math.max(0, config.max - count),
      retryAfterSeconds: allowed ? 0 : ttl,
      backend: "upstash",
    };
  } catch {
    return null;
  }
}

export async function checkPostgresRateLimit(
  key: string,
  config: RateLimitConfig,
  queryRaw: typeof prisma.$queryRaw = prisma.$queryRaw.bind(prisma)
): Promise<RateLimitResult | null> {
  try {
    const windowSecs = Math.max(1, Math.floor(config.windowSeconds));
    const rows = await queryRaw<
      Array<{ count: number; reset_at?: Date; retry_after_secs?: number }>
    >`
      INSERT INTO "rate_limits" ("key", "count", "reset_at")
      VALUES (${key}, 1, (NOW() AT TIME ZONE 'UTC') + make_interval(secs => ${windowSecs}))
      ON CONFLICT ("key") DO UPDATE
      SET
        "count" = CASE
          WHEN "rate_limits"."reset_at" <= (NOW() AT TIME ZONE 'UTC') THEN 1
          ELSE "rate_limits"."count" + 1
        END,
        "reset_at" = CASE
          WHEN "rate_limits"."reset_at" <= (NOW() AT TIME ZONE 'UTC') THEN (NOW() AT TIME ZONE 'UTC') + make_interval(secs => ${windowSecs})
          ELSE "rate_limits"."reset_at"
        END
      RETURNING
        "count",
        "reset_at",
        EXTRACT(EPOCH FROM ("reset_at" - (NOW() AT TIME ZONE 'UTC')))::double precision AS "retry_after_secs"
    `;

    const row = rows?.[0];
    if (!row) return null;

    const count = Number(row.count);
    const allowed = count <= config.max;
    const rawRetrySecs =
      row.retry_after_secs !== undefined && Number.isFinite(Number(row.retry_after_secs))
        ? Number(row.retry_after_secs)
        : row.reset_at
        ? (new Date(row.reset_at).getTime() - Date.now()) / 1000
        : windowSecs;
    const retryAfterSeconds = allowed ? 0 : Math.max(1, Math.ceil(rawRetrySecs));

    // Opportunistically prune expired buckets (~1% of requests)
    if (Math.random() < 0.01) {
      prisma.$executeRaw`DELETE FROM "rate_limits" WHERE "reset_at" <= (NOW() AT TIME ZONE 'UTC')`.catch(
        () => {}
      );
    }

    return {
      allowed,
      limit: config.max,
      remaining: Math.max(0, config.max - count),
      retryAfterSeconds,
      backend: "postgres",
    };
  } catch {
    // Gracefully fall back if rate_limits table is not yet migrated or DB is unreachable
    return null;
  }
}

export async function checkRateLimit(
  identifier: string,
  config: RateLimitConfig,
  options?: { pgQueryRaw?: typeof prisma.$queryRaw }
): Promise<RateLimitResult> {
  const bucketKey = `rl:${config.namespace}:${identifier}`;

  const upstash = await checkUpstashRateLimit(bucketKey, config);
  if (upstash) return upstash;

  const pg = await checkPostgresRateLimit(bucketKey, config, options?.pgQueryRaw);
  if (pg) return pg;

  const now = Date.now();
  pruneExpiredMemoryBuckets(now);

  const windowMs = config.windowSeconds * 1000;
  const existing = memoryBuckets.get(bucketKey);

  if (!existing || existing.resetAt <= now) {
    memoryBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      limit: config.max,
      remaining: Math.max(0, config.max - 1),
      retryAfterSeconds: 0,
      backend: "memory",
    };
  }

  existing.count += 1;
  const allowed = existing.count <= config.max;
  const retryAfterSeconds = allowed
    ? 0
    : Math.max(1, Math.ceil((existing.resetAt - now) / 1000));

  return {
    allowed,
    limit: config.max,
    remaining: Math.max(0, config.max - existing.count),
    retryAfterSeconds,
    backend: "memory",
  };
}

export function rateLimitExceededResponse(
  result: RateLimitResult,
  message = "Too many requests. Please wait before trying again."
): NextResponse {
  return NextResponse.json(
    {
      error: message,
      retryAfterSeconds: result.retryAfterSeconds,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSeconds),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": String(result.remaining),
      },
    }
  );
}

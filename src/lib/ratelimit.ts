import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { headers } from "next/headers";
import { env } from "@/env";

/**
 * Rate limits (Upstash, sliding window). In local development without Upstash
 * credentials an in-memory fixed window is used; production requires Upstash
 * (enforced by src/env.schema.ts).
 */

type Limit = { requests: number; windowSec: number };

export const LIMITS = {
  magicLinkEmail: { requests: 3, windowSec: 15 * 60 },
  magicLinkIp: { requests: 3, windowSec: 15 * 60 },
  upload: { requests: 10, windowSec: 60 * 60 },
  aiGeneration: { requests: 5, windowSec: 60 * 60 },
  search: { requests: 60, windowSec: 60 },
} satisfies Record<string, Limit>;

export type LimitName = keyof typeof LIMITS;
export type LimitResult = { success: boolean; retryAfterSec: number };

const redis =
  env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN })
    : null;

const limiters = new Map<LimitName, Ratelimit>();
function upstashLimiter(name: LimitName): Ratelimit {
  let l = limiters.get(name);
  if (!l && redis) {
    const { requests, windowSec } = LIMITS[name];
    l = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(requests, `${windowSec} s`),
      prefix: `bsd:rl:${name}`,
    });
    limiters.set(name, l);
  }
  return l!;
}

const memory = new Map<string, { count: number; resetAt: number }>();
function memoryLimit(key: string, { requests, windowSec }: Limit): LimitResult {
  const now = Date.now();
  const entry = memory.get(key);
  if (!entry || entry.resetAt <= now) {
    memory.set(key, { count: 1, resetAt: now + windowSec * 1000 });
    return { success: true, retryAfterSec: 0 };
  }
  entry.count += 1;
  if (entry.count > requests) return { success: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  return { success: true, retryAfterSec: 0 };
}

export async function rateLimit(name: LimitName, identifier: string): Promise<LimitResult> {
  if (!redis) return memoryLimit(`${name}:${identifier}`, LIMITS[name]);
  const r = await upstashLimiter(name).limit(identifier);
  return { success: r.success, retryAfterSec: Math.max(0, Math.ceil((r.reset - Date.now()) / 1000)) };
}

/** Best-effort client IP (Vercel sets x-forwarded-for). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

export function formatRetry(sec: number): string {
  const min = Math.max(1, Math.ceil(sec / 60));
  return `Too many attempts. Please try again in ${min} min.`;
}

import "server-only";
import { createHash } from "node:crypto";
import { embed } from "ai";
import { Redis } from "@upstash/redis";
import { env } from "@/env";
import { embeddingModel, EMBEDDING_DIMENSIONS } from "./provider";

const redis =
  env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN })
    : null;

/** Embed text; throws on failure or after `timeoutMs`. */
export async function embedText(text: string, timeoutMs = 10_000): Promise<number[]> {
  const { model, providerOptions } = embeddingModel();
  const { embedding } = await embed({
    model,
    value: text,
    providerOptions,
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(timeoutMs),
  });
  if (embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(`embedding has ${embedding.length} dims, expected ${EMBEDDING_DIMENSIONS}`);
  }
  return embedding;
}

/** Query embeddings are cached for 24h (Upstash) and time out after 2s. */
export async function embedQuery(q: string): Promise<number[]> {
  const key = `bsd:qemb:${env.EMBEDDING_MODEL}:${createHash("sha256").update(q.toLowerCase()).digest("hex")}`;
  if (redis) {
    const cached = await redis.get<number[]>(key).catch(() => null);
    if (Array.isArray(cached) && cached.length === EMBEDDING_DIMENSIONS) return cached;
  }
  const vec = await embedText(q, 2_000);
  if (redis) await redis.set(key, vec, { ex: 60 * 60 * 24 }).catch(() => undefined);
  return vec;
}

/** pgvector literal, e.g. "[0.1,0.2]". Only numbers are ever interpolated. */
export function toVectorLiteral(v: number[]): string {
  return `[${v.map((x) => (Number.isFinite(x) ? x : 0)).join(",")}]`;
}

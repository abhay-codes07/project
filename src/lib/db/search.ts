import "server-only";
import { prisma } from "./client";
import { embedQuery, toVectorLiteral } from "@/lib/ai/embed";

/**
 * Ranked search over public profiles. All values are bound parameters
 * (Prisma tagged templates); the consent rule is repeated in every SQL
 * statement and re-applied by the caller via publicProfileWhere().
 */

export function looksSemantic(q: string): boolean {
  return q.trim().split(/\s+/).length >= 3 || q.trim().endsWith("?");
}

type Scored = { id: string; score: number };

async function keywordSearch(q: string): Promise<Scored[]> {
  return prisma.$queryRaw<Scored[]>`
    SELECT id,
           (ts_rank(to_tsvector('english', "searchText"), websearch_to_tsquery('english', ${q}))
            + word_similarity(${q}, "searchText"))::float8 AS score
    FROM "Profile"
    WHERE "directoryConsent" = true AND status = 'PUBLISHED'
      AND (to_tsvector('english', "searchText") @@ websearch_to_tsquery('english', ${q})
           OR word_similarity(${q}, "searchText") > 0.35)
    ORDER BY score DESC
    LIMIT 200`;
}

async function semanticSearch(q: string): Promise<Scored[]> {
  const vec = toVectorLiteral(await embedQuery(q));
  return prisma.$queryRaw<Scored[]>`
    SELECT id, (1 - (embedding <=> ${vec}::vector))::float8 AS score
    FROM "Profile"
    WHERE "directoryConsent" = true AND status = 'PUBLISHED' AND embedding IS NOT NULL
    ORDER BY embedding <=> ${vec}::vector
    LIMIT 100`;
}

/** Blend: 0.6 semantic + 0.4 keyword (keyword normalised to 0..1). */
export function blend(keyword: Scored[], semantic: Scored[], minSimilarity = 0.35): string[] {
  const maxK = Math.max(1e-9, ...keyword.map((k) => k.score));
  const scores = new Map<string, number>();
  for (const k of keyword) scores.set(k.id, 0.4 * (k.score / maxK));
  for (const s of semantic) {
    if (s.score < minSimilarity && !scores.has(s.id)) continue;
    scores.set(s.id, (scores.get(s.id) ?? 0) + 0.6 * s.score);
  }
  return [...scores.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

export async function searchProfileIds(q: string): Promise<{ ids: string[]; mode: "keyword" | "semantic" }> {
  const keyword = await keywordSearch(q);
  if (!looksSemantic(q)) return { ids: keyword.map((k) => k.id), mode: "keyword" };
  try {
    const semantic = await semanticSearch(q);
    return { ids: blend(keyword, semantic), mode: "semantic" };
  } catch {
    // Embedding failed or timed out: fall back silently to keyword results.
    return { ids: keyword.map((k) => k.id), mode: "keyword" };
  }
}

/** Store a profile's embedding (called on publish; failures are non-fatal). */
export async function storeEmbedding(profileId: string, embedding: number[] | null): Promise<void> {
  if (embedding === null) {
    await prisma.$executeRaw`UPDATE "Profile" SET embedding = NULL WHERE id = ${profileId}`;
    return;
  }
  const vec = toVectorLiteral(embedding);
  await prisma.$executeRaw`UPDATE "Profile" SET embedding = ${vec}::vector WHERE id = ${profileId}`;
}

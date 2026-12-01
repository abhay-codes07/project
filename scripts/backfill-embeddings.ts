/**
 * Compute embeddings for published profiles that don't have one yet
 * (e.g. the seed profiles). Uses EMBEDDING_MODEL / AI_API_KEY from the env.
 * Usage: npm run embeddings:backfill
 */
import { PrismaClient } from "@prisma/client";
import { embed } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";

const prisma = new PrismaClient();
const name = process.env.EMBEDDING_MODEL ?? "";
const key = process.env.EMBEDDING_API_KEY || process.env.AI_API_KEY || "";
if (!name || !key) {
  console.error("EMBEDDING_MODEL and AI_API_KEY (or EMBEDDING_API_KEY) are required.");
  process.exit(1);
}
const isOpenAI = /^(text-embedding|gpt|o\d)/i.test(name);
const model = isOpenAI
  ? createOpenAI({ apiKey: key }).textEmbeddingModel(name)
  : createGoogleGenerativeAI({ apiKey: key }).textEmbeddingModel(name);
const providerOptions: Record<string, Record<string, number>> = isOpenAI
  ? { openai: { dimensions: 1536 } }
  : { google: { outputDimensionality: 1536 } };

async function main() {
  const rows = await prisma.$queryRaw<{ id: string; searchText: string }[]>`
    SELECT id, "searchText" FROM "Profile"
    WHERE status = 'PUBLISHED' AND embedding IS NULL AND "searchText" <> ''`;
  let done = 0;
  for (const r of rows) {
    const { embedding } = await embed({ model, value: r.searchText, providerOptions });
    const vec = `[${embedding.join(",")}]`;
    await prisma.$executeRaw`UPDATE "Profile" SET embedding = ${vec}::vector WHERE id = ${r.id}`;
    done++;
  }
  console.log(`Embedded ${done} profile(s).`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

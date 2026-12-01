import "server-only";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { EmbeddingModel, LanguageModel } from "ai";
import { env } from "@/env";

/**
 * The model is chosen by environment variable only. Swapping Gemini for
 * OpenAI (or back) is a config change: AI_MODEL / AI_API_KEY / EMBEDDING_MODEL.
 */

export type Provider = "google" | "openai";

export function providerFor(model: string): Provider {
  return /^(gpt|o\d|text-embedding|chatgpt)/i.test(model) ? "openai" : "google";
}

function client(provider: Provider, apiKey: string) {
  return provider === "openai" ? createOpenAI({ apiKey }) : createGoogleGenerativeAI({ apiKey });
}

export function languageModel(): LanguageModel {
  const model = env.AI_MODEL;
  const provider = providerFor(model);
  return client(provider, env.AI_API_KEY)(model);
}

export const EMBEDDING_DIMENSIONS = 1536;

export function embeddingModel(): {
  model: EmbeddingModel<string>;
  providerOptions: Record<string, Record<string, number>>;
} {
  const name = env.EMBEDDING_MODEL;
  const provider = providerFor(name);
  const key = env.EMBEDDING_API_KEY || env.AI_API_KEY;
  if (provider === "openai") {
    return {
      model: createOpenAI({ apiKey: key }).textEmbeddingModel(name),
      providerOptions: { openai: { dimensions: EMBEDDING_DIMENSIONS } },
    };
  }
  return {
    model: createGoogleGenerativeAI({ apiKey: key }).textEmbeddingModel(name),
    providerOptions: { google: { outputDimensionality: EMBEDDING_DIMENSIONS } },
  };
}

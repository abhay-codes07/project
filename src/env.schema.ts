import { z } from "zod";

/**
 * Schema for every environment variable. Kept free of "server-only" so the
 * prebuild check (scripts/check-env.ts) can import it too.
 */

const postgresUrl = z
  .string()
  .url()
  .refine((v) => v.startsWith("postgres://") || v.startsWith("postgresql://"), "must be a Postgres URL")
  .refine(
    (v) => process.env.NODE_ENV !== "production" || v.includes("sslmode=require"),
    "must include sslmode=require in production",
  );

export const serverSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: postgresUrl,
  DIRECT_URL: postgresUrl,
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters (run: npx auth secret)"),
  AUTH_GOOGLE_ID: z.string().min(1),
  AUTH_GOOGLE_SECRET: z.string().min(1),
  AUTH_RESEND_KEY: z.string().min(1),
  EMAIL_FROM: z.string().min(3),
  BLOB_READ_WRITE_TOKEN: z.string().min(1),
  AI_API_KEY: z.string().min(1),
  /** e.g. "gemini-2.5-flash" or "gpt-4.1-mini"; provider is inferred from the name. */
  AI_MODEL: z.string().min(1),
  /** e.g. "gemini-embedding-001" or "text-embedding-3-small" (stored as 1536 dims). */
  EMBEDDING_MODEL: z.string().min(1),
  /** Optional: key for the embedding provider if it differs from AI_API_KEY's provider. */
  EMBEDDING_API_KEY: z.string().optional(),
  // Required in production. In local development, if unset, an in-memory
  // limiter is used instead (see src/lib/ratelimit.ts).
  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),
});

export const clientSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().url(),
});

export const envSchema = serverSchema
  .extend(clientSchema.shape)
  .refine((e) => e.NODE_ENV !== "production" || (!!e.UPSTASH_REDIS_REST_URL && !!e.UPSTASH_REDIS_REST_TOKEN), {
    message: "UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required in production",
    path: ["UPSTASH_REDIS_REST_URL"],
  });
export type Env = z.infer<typeof envSchema>;

export function formatEnvIssues(issues: z.core.$ZodIssue[]): string {
  const problems = issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
  return `Invalid or missing environment variables:\n${problems}\nSee .env.example.`;
}

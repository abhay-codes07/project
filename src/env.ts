import "server-only";
import { envSchema, formatEnvIssues, type Env } from "./env.schema";

/**
 * Validated environment. The app fails fast if a variable is missing or
 * malformed. Nothing secret is ever prefixed NEXT_PUBLIC_.
 *
 * SKIP_ENV_VALIDATION=1 exists only for CI lint/typecheck/unit-test jobs that
 * never talk to real services. Never set it on Vercel.
 */
function parse(): Env {
  if (process.env.SKIP_ENV_VALIDATION === "1") {
    return process.env as unknown as Env;
  }
  const result = envSchema.safeParse(process.env);
  if (!result.success) throw new Error(formatEnvIssues(result.error.issues));
  return result.data;
}

export const env = parse();

/** Canonical site origin without a trailing slash. */
export const siteUrl = (env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

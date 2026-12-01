/**
 * Prebuild guard: `npm run build` fails with a clear message if any required
 * environment variable is missing or malformed.
 */
import { loadEnvConfig } from "@next/env";
import { envSchema, formatEnvIssues } from "../src/env.schema";

// Same .env loading order as Next.js (.env.local, .env.production, .env ...).
loadEnvConfig(process.cwd(), false);

if (process.env.SKIP_ENV_VALIDATION === "1") {
  console.log("env check skipped (SKIP_ENV_VALIDATION=1)");
  process.exit(0);
}
const result = envSchema.safeParse(process.env);
if (!result.success) {
  console.error(formatEnvIssues(result.error.issues));
  process.exit(1);
}
console.log("env OK");

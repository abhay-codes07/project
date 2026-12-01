import "server-only";
import { z } from "zod";
import { AuthError } from "@/lib/auth/guards";

export type ActionResult<T = undefined> =
  { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string> };

/**
 * Wraps a Server Action body: maps known errors to friendly messages and
 * never returns stack traces, Prisma errors or internal ids to the client.
 */
export async function safeAction<T>(name: string, fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof AuthError) {
      return {
        ok: false,
        error: e.code === "FORBIDDEN" ? "You don't have permission to do that." : "Please sign in again.",
      };
    }
    if (e instanceof z.ZodError) return zodFailure(e);
    // Next.js control-flow errors (redirect/notFound) must propagate.
    if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_"))
      throw e;
    console.error(`[action] ${name} failed: ${(e as Error)?.name ?? "Error"}`);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

export function zodFailure(e: z.ZodError): { ok: false; error: string; fieldErrors: Record<string, string> } {
  const fieldErrors: Record<string, string> = {};
  for (const i of e.issues) {
    const key = i.path.join(".") || "_";
    if (!fieldErrors[key]) fieldErrors[key] = i.code === "unrecognized_keys" ? "Unknown field submitted" : i.message;
  }
  const unknownKeys = e.issues.some((i) => i.code === "unrecognized_keys");
  return {
    ok: false,
    error: unknownKeys ? "That request contained fields you can't change." : "Please fix the highlighted fields.",
    fieldErrors,
  };
}

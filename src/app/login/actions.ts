"use server";

import { z } from "zod";
import { AuthError as NextAuthError } from "next-auth";
import { signIn } from "@/lib/auth/auth";
import { clientIp, formatRetry, rateLimit } from "@/lib/ratelimit";

export type LoginState = { error?: string; sent?: boolean };

const emailSchema = z.object({ email: z.email().max(254) }).strict();

/** Magic link, rate-limited to 3 per 15 min per email AND per IP. */
export async function requestMagicLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = emailSchema.safeParse({
    email: String(formData.get("email") ?? "")
      .trim()
      .toLowerCase(),
  });
  if (!parsed.success) return { error: "Please enter a valid email address." };
  const { email } = parsed.data;

  const [byEmail, byIp] = await Promise.all([
    rateLimit("magicLinkEmail", email),
    rateLimit("magicLinkIp", await clientIp()),
  ]);
  if (!byEmail.success || !byIp.success) {
    return { error: formatRetry(Math.max(byEmail.retryAfterSec, byIp.retryAfterSec)) };
  }

  try {
    await signIn("resend", { email, redirect: false, redirectTo: "/dashboard" });
    return { sent: true };
  } catch (e) {
    if (e instanceof NextAuthError) return { error: "We couldn't send the email. Please try again." };
    throw e;
  }
}

export async function signInWithGoogle() {
  await signIn("google", { redirectTo: "/dashboard" });
}

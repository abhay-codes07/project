import "server-only";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import type { Role } from "@prisma/client";
import { authAdapter } from "@/lib/db/auth-adapter";
import { env } from "@/env";

declare module "next-auth" {
  interface Session {
    user: { id: string; role: Role; email: string; name?: string | null; image?: string | null };
  }
}

/**
 * Auth.js: Google OAuth + email magic link (Resend). No passwords are stored
 * anywhere, so there is nothing to hash or leak. (If a password login is ever
 * added: argon2id via a maintained library, plus a lockout.)
 *
 * Database sessions: cookies are httpOnly, sameSite=lax, and secure on HTTPS
 * (Auth.js defaults). Signing out deletes the session row.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: authAdapter,
  session: { strategy: "database", maxAge: 30 * 24 * 60 * 60 },
  secret: env.AUTH_SECRET,
  trustHost: true,
  providers: [
    Google({ clientId: env.AUTH_GOOGLE_ID, clientSecret: env.AUTH_GOOGLE_SECRET }),
    Resend({ apiKey: env.AUTH_RESEND_KEY, from: env.EMAIL_FROM }),
  ],
  pages: { signIn: "/login", verifyRequest: "/login?sent=1", error: "/login" },
  callbacks: {
    session({ session, user }) {
      // Expose only id and role; role is read from the DB row, never the client.
      const u = user as typeof user & { role: Role };
      session.user.id = u.id;
      session.user.role = u.role;
      return session;
    },
  },
  logger: {
    // Never log PII or tokens; keep only the error code.
    error(error) {
      console.error(`[auth] ${error.name}`);
    },
    warn() {},
    debug() {},
  },
});

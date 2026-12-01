import "server-only";
import { notFound, redirect } from "next/navigation";
import { auth } from "./auth";

/**
 * Auth is checked where data is touched: every server page, Server Action and
 * Route Handler that needs a user calls one of these. proxy.ts only does a
 * convenience redirect and is never the only check.
 */

export type SessionUser = { id: string; role: "STUDENT" | "ADMIN"; email: string; name?: string | null };

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth();
  const u = session?.user;
  if (!u?.id) return null;
  return { id: u.id, role: u.role, email: u.email, name: u.name };
}

/** For pages: redirects signed-out visitors to /login. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

/** For pages: non-admins get a 404 so the admin area looks like it does not exist. */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") notFound();
  return user;
}

export class AuthError extends Error {
  constructor(public code: "UNAUTHENTICATED" | "FORBIDDEN") {
    super(code);
  }
}

/** For Server Actions: throws instead of redirecting, so callers return a clean error. */
export async function assertUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new AuthError("UNAUTHENTICATED");
  return user;
}

export async function assertAdmin(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new AuthError("UNAUTHENTICATED");
  if (user.role !== "ADMIN") throw new AuthError("FORBIDDEN");
  return user;
}

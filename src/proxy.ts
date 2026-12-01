import { NextResponse, type NextRequest } from "next/server";

/**
 * Convenience redirect ONLY: sends visitors with no session cookie away from
 * /dashboard to /login. It does not authorise anything. Every page, Server
 * Action and Route Handler re-checks the session itself (src/lib/auth/guards.ts).
 */
export function proxy(request: NextRequest) {
  const hasSession =
    request.cookies.has("authjs.session-token") || request.cookies.has("__Secure-authjs.session-token");
  if (!hasSession) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};

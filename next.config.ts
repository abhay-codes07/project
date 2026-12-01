import type { NextConfig } from "next";

/**
 * Content-Security-Policy.
 *
 * Trade-off: public profile pages are statically generated and cached (ISR) so
 * they are fast for people and AI crawlers. A nonce-based CSP would need a fresh
 * nonce per request, which forces every page into dynamic rendering and kills
 * that cache. So we use a static policy: scripts and styles may only come from
 * our own origin, with 'unsafe-inline' because Next.js injects inline bootstrap
 * scripts and styles that cannot be hashed ahead of time. Everything else
 * (objects, framing, base URI, form targets, outbound connections) is locked to
 * 'self' or 'none'. All user text is rendered through React, which escapes it,
 * and JSON-LD goes through safeJsonLd(), so inline injection has no entry point.
 */
const csp = [
  "default-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self' https://accounts.google.com",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  // Browser uploads go straight to Vercel Blob (see src/lib/upload/blob.ts).
  "connect-src 'self' https://vercel.com https://*.blob.vercel-storage.com",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "X-Frame-Options", value: "DENY" },
];

const nextConfig: NextConfig = {
  // Classic ISR + revalidatePath model (see README: "Caching").
  cacheComponents: false,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  // No Access-Control-Allow-Origin headers anywhere: same-origin only.
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async rewrites() {
    return {
      // The App Router cannot name a segment "[slug].md", so the Markdown view
      // of a profile is served by a route handler behind this rewrite.
      beforeFiles: [{ source: "/students/:slug([a-z0-9-]+)\\.md", destination: "/md/students/:slug" }],
      afterFiles: [],
      fallback: [],
    };
  },
  serverExternalPackages: ["@prisma/client", "unpdf"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

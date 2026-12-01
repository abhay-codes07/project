import type { MetadataRoute } from "next";

const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

/**
 * Explicitly welcomes AI crawlers. Disallows only private areas. The admin
 * area is deliberately NOT listed here, so robots.txt doesn't advertise it.
 */
export default function robots(): MetadataRoute.Robots {
  const disallow = ["/dashboard", "/api"];
  const aiBots = [
    "GPTBot",
    "OAI-SearchBot",
    "ChatGPT-User",
    "PerplexityBot",
    "ClaudeBot",
    "Claude-SearchBot",
    "Google-Extended",
  ];
  return {
    rules: [
      ...aiBots.map((userAgent) => ({ userAgent, allow: "/", disallow })),
      { userAgent: "*", allow: "/", disallow },
    ],
    sitemap: `${site}/sitemap.xml`,
    host: site,
  };
}

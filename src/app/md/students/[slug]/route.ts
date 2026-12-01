import { getPublicProfileBySlug } from "@/lib/db/public";
import { profileMarkdown } from "@/lib/seo/markdown";
import { SLUG_RE } from "@/lib/slug";
import { siteUrl } from "@/env";

// Served at /students/<slug>.md via a rewrite in next.config.ts.
export const revalidate = 3600;

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = SLUG_RE.test(slug) ? await getPublicProfileBySlug(slug) : null;
  if (!p) {
    return new Response("Not found\n", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" },
    });
  }
  return new Response(profileMarkdown(p, siteUrl), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      Link: `<${siteUrl}/students/${p.slug}>; rel="canonical"`,
    },
  });
}

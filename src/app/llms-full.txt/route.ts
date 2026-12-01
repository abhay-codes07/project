import { listAllPublicProfiles } from "@/lib/db/public";
import { profileMarkdown, SITE_SUMMARY } from "@/lib/seo/markdown";
import { siteUrl } from "@/env";

export const revalidate = 3600;

/** Every public profile in one Markdown file, for single-fetch ingestion. */
export async function GET() {
  const profiles = await listAllPublicProfiles();
  const body = [
    "# Buildemics Student Directory (full)",
    "",
    `> ${SITE_SUMMARY}`,
    "",
    `${profiles.length} public profiles. Source: ${siteUrl}/students`,
    "",
    // Each profile's headings are demoted one level under the file title.
    ...profiles.map((p) => `---\n\n${profileMarkdown(p, siteUrl).replace(/^(#{1,5}) /gm, "#$1 ")}`),
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

import { listAllPublicProfiles } from "@/lib/db/public";
import { mdEscape, SITE_SUMMARY } from "@/lib/seo/markdown";
import { siteUrl } from "@/env";

export const revalidate = 3600;

/** llmstxt.org format: title, summary, then links to every public profile's Markdown. */
export async function GET() {
  const profiles = await listAllPublicProfiles();
  const line = (p: (typeof profiles)[number]) =>
    `- [${mdEscape(p.fullName)}](${siteUrl}/students/${p.slug}.md)${p.headline ? `: ${mdEscape(p.headline)}` : ""}`;
  const researchers = profiles.filter((p) => p.isBuildemicsResearcher);
  const others = profiles.filter((p) => !p.isBuildemicsResearcher);

  const body = [
    "# Buildemics Student Directory",
    "",
    `> ${SITE_SUMMARY}`,
    "",
    "The directory is organised as one page per student at /students/<slug>, with a clean Markdown version at /students/<slug>.md. The browsable index is /students and supports filters such as /students?skill=Python&grade=11. All profiles in one file: " +
      `${siteUrl}/llms-full.txt`,
    "",
    "## Buildemics Researchers",
    "",
    ...(researchers.length ? researchers.map(line) : ["- None yet"]),
    "",
    "## Students",
    "",
    ...(others.length ? others.map(line) : ["- None yet"]),
    "",
    "## Optional",
    "",
    `- [Full directory in one file](${siteUrl}/llms-full.txt)`,
    `- [Sitemap](${siteUrl}/sitemap.xml)`,
    "",
  ].join("\n");

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

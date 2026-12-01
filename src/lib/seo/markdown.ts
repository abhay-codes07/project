import type { PublicProfile } from "@/lib/privacy/public-profile";

/** Escape characters that would change Markdown structure. */
export function mdEscape(s: string): string {
  return s.replace(/([\\`*_{}[\]()#+!|<>])/g, "\\$1").replace(/\n+/g, " ");
}

function link(label: string, url: string) {
  return `[${mdEscape(label)}](${url.replace(/[()\s<>]/g, (c) => encodeURIComponent(c))})`;
}

/** Clean Markdown of one public profile (built from the DTO; hidden fields absent). */
export function profileMarkdown(p: PublicProfile, site: string): string {
  const url = `${site}/students/${p.slug}`;
  const lines: string[] = [`# ${mdEscape(p.fullName)}`, ""];
  if (p.headline) lines.push(`> ${mdEscape(p.headline)}`, "");
  const facts: string[] = [];
  if (p.isBuildemicsResearcher)
    facts.push(`- **Buildemics Researcher**${p.programmeName ? ` (${mdEscape(p.programmeName)})` : ""}`);
  if (p.school) facts.push(`- **School:** ${mdEscape(p.school)}`);
  if (p.grade) facts.push(`- **Grade:** ${p.grade}`);
  if (p.location) facts.push(`- **Location:** ${mdEscape(p.location)}`);
  if (p.subjects.length) facts.push(`- **Subjects:** ${p.subjects.map(mdEscape).join(", ")}`);
  facts.push(`- **Profile:** ${url}`, `- **Last updated:** ${p.updatedAt.slice(0, 10)}`);
  lines.push(...facts, "");
  if (p.bio) lines.push("## About", "", mdEscape(p.bio), "");
  if (p.research.length) {
    lines.push("## Research", "");
    for (const r of p.research) {
      const meta = [r.year, r.mentor ? `mentor: ${mdEscape(r.mentor)}` : null].filter(Boolean).join(", ");
      lines.push(`### ${mdEscape(r.title)}${meta ? ` (${meta})` : ""}`, "");
      if (r.summary) lines.push(mdEscape(r.summary), "");
      if (r.url) lines.push(link("Link", r.url), "");
    }
  }
  if (p.projects.length) {
    lines.push("## Projects", "");
    for (const x of p.projects) {
      lines.push(`### ${mdEscape(x.title)}`, "");
      if (x.description) lines.push(mdEscape(x.description), "");
      if (x.tags.length) lines.push(`Tags: ${x.tags.map(mdEscape).join(", ")}`, "");
      if (x.url) lines.push(link("Link", x.url), "");
    }
  }
  if (p.skills.length) lines.push("## Skills", "", p.skills.map((s) => `- ${mdEscape(s)}`).join("\n"), "");
  if (p.links.length) lines.push("## Links", "", p.links.map((l) => `- ${link(l.label, l.url)}`).join("\n"), "");
  return (
    lines
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim() + "\n"
  );
}

export const SITE_SUMMARY =
  "Buildemics runs research and building programmes for school students (grades 6-12). This directory lists students who chose to make their profile public: their projects, research, skills and subjects. Students flagged as Buildemics Researchers have completed a Buildemics research programme and are listed first. Every profile is published only with the student's explicit consent and can be removed by them at any time; email addresses are never published.";

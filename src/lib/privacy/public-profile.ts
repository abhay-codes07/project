/**
 * Pure privacy rules for public profile data. No database access here, so the
 * rules can be unit tested directly. src/lib/db/public.ts wires them to Prisma.
 */

/** The ONE rule every public read must apply. */
export function publicProfileWhere() {
  return { directoryConsent: true, status: "PUBLISHED" as const };
}

/** Fields a student may hide one by one. Links are hidden per item as "link:<index>". */
export const HIDEABLE_FIELDS = ["school", "grade", "location"] as const;
export type HideableField = (typeof HIDEABLE_FIELDS)[number];

export function isHideableKey(key: string): boolean {
  return (HIDEABLE_FIELDS as readonly string[]).includes(key) || /^link:\d{1,2}$/.test(key);
}

export type PublicLink = { label: string; url: string };
export type PublicProject = { title: string; description: string; url: string | null; tags: string[] };
export type PublicResearch = {
  title: string;
  summary: string;
  mentor: string | null;
  year: number | null;
  url: string | null;
};

/** Shape of a profile row as selected by the public queries (see publicSelect). */
export type ProfileRowForPublic = {
  slug: string;
  fullName: string;
  headline: string | null;
  school: string | null;
  grade: number | null;
  location: string | null;
  bio: string | null;
  avatarUrl: string | null;
  skills: string[];
  subjects: string[];
  links: unknown;
  hiddenFields: string[];
  isBuildemicsResearcher: boolean;
  programmeName: string | null;
  updatedAt: Date;
  publishedAt: Date | null;
  projects?: { title: string; description: string; url: string | null; tags: string[] }[];
  research?: { title: string; summary: string; mentor: string | null; year: number | null; url: string | null }[];
};

/** What is allowed to leave the server. No email, no userId, no ids, no hidden fields. */
export type PublicProfile = {
  slug: string;
  fullName: string;
  headline: string | null;
  school: string | null;
  grade: number | null;
  location: string | null;
  bio: string | null;
  avatarUrl: string | null;
  skills: string[];
  subjects: string[];
  links: PublicLink[];
  isBuildemicsResearcher: boolean;
  programmeName: string | null;
  updatedAt: string;
  publishedAt: string | null;
  projects: PublicProject[];
  research: PublicResearch[];
};

function httpsOnly(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

export function parseLinks(raw: unknown): PublicLink[] {
  if (!Array.isArray(raw)) return [];
  const out: PublicLink[] = [];
  for (const item of raw) {
    if (item && typeof item === "object" && "label" in item && "url" in item) {
      const label = String((item as { label: unknown }).label).slice(0, 60);
      const url = httpsOnly(String((item as { url: unknown }).url));
      if (label && url) out.push({ label, url });
    }
  }
  return out;
}

/**
 * DTO mapper. Builds a NEW object from whitelisted fields only (never spreads
 * the row), then drops every field the student hid.
 */
export function toPublicProfile(row: ProfileRowForPublic): PublicProfile {
  const hidden = new Set(row.hiddenFields ?? []);
  const links = parseLinks(row.links).filter((_, i) => !hidden.has(`link:${i}`));

  return {
    slug: row.slug,
    fullName: row.fullName,
    headline: row.headline,
    school: hidden.has("school") ? null : row.school,
    grade: hidden.has("grade") ? null : row.grade,
    location: hidden.has("location") ? null : row.location,
    bio: row.bio,
    avatarUrl: row.avatarUrl,
    skills: [...row.skills],
    subjects: [...row.subjects],
    links,
    isBuildemicsResearcher: row.isBuildemicsResearcher,
    programmeName: row.isBuildemicsResearcher ? row.programmeName : null,
    updatedAt: row.updatedAt.toISOString(),
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    projects: (row.projects ?? []).map((p) => ({
      title: p.title,
      description: p.description,
      url: httpsOnly(p.url),
      tags: [...p.tags],
    })),
    research: (row.research ?? []).map((r) => ({
      title: r.title,
      summary: r.summary,
      mentor: r.mentor,
      year: r.year,
      url: httpsOnly(r.url),
    })),
  };
}

/**
 * Text used for keyword search and embeddings. Built from the PUBLIC DTO, so a
 * hidden field can never be matched (and so can't be inferred by searching).
 */
export function buildSearchText(p: PublicProfile): string {
  return [
    p.fullName,
    p.headline,
    p.bio,
    p.school,
    p.location,
    p.skills.join(" "),
    p.subjects.join(" "),
    ...p.projects.map((x) => `${x.title} ${x.description} ${x.tags.join(" ")}`),
    ...p.research.map((x) => `${x.title} ${x.summary}`),
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 8000);
}

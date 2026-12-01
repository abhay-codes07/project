import "server-only";
import { prisma } from "./client";
import { publicProfileWhere, toPublicProfile, type PublicProfile } from "@/lib/privacy/public-profile";
import { buildDirectoryWhere, PAGE_SIZE, type DirectoryFilters } from "@/lib/privacy/directory-query";
import { searchProfileIds } from "./search";

export { publicProfileWhere, toPublicProfile };
export type { PublicProfile };

/** Explicit select: email, userId, embedding etc. are never read for public use. */
export const publicSelect = {
  slug: true,
  fullName: true,
  headline: true,
  school: true,
  grade: true,
  location: true,
  bio: true,
  avatarUrl: true,
  skills: true,
  subjects: true,
  links: true,
  hiddenFields: true,
  isBuildemicsResearcher: true,
  programmeName: true,
  updatedAt: true,
  publishedAt: true,
  projects: {
    select: { title: true, description: true, url: true, tags: true },
    orderBy: { order: "asc" as const },
  },
  research: {
    select: { title: true, summary: true, mentor: true, year: true, url: true },
    orderBy: { order: "asc" as const },
  },
};

const featuredFirst = [{ isBuildemicsResearcher: "desc" as const }, { updatedAt: "desc" as const }];

export async function getPublicProfileBySlug(slug: string): Promise<PublicProfile | null> {
  const row = await prisma.profile.findFirst({
    where: { AND: [publicProfileWhere(), { slug }] },
    select: publicSelect,
  });
  return row ? toPublicProfile(row) : null;
}

/** For an old slug, the current slug of the same profile, only if it is public. */
export async function resolveSlugRedirect(oldSlug: string): Promise<string | null> {
  const r = await prisma.slugRedirect.findUnique({
    where: { oldSlug },
    select: { profile: { select: { slug: true, directoryConsent: true, status: true } } },
  });
  if (!r) return null;
  const pw = publicProfileWhere();
  const p = r.profile;
  return p.directoryConsent === pw.directoryConsent && p.status === pw.status ? p.slug : null;
}

export type DirectoryResult = {
  profiles: PublicProfile[];
  total: number;
  page: number;
  pageCount: number;
  searchMode: "none" | "keyword" | "semantic";
};

export async function listPublicProfiles(filters: DirectoryFilters): Promise<DirectoryResult> {
  const skip = (filters.page - 1) * PAGE_SIZE;

  if (filters.q) {
    // Ranked search: raw SQL returns ids in rank order (consent rule applied in
    // that SQL too), then rows are re-read through publicProfileWhere().
    const { ids, mode } = await searchProfileIds(filters.q);
    const where = buildDirectoryWhere(filters, ids);
    const rows = await prisma.profile.findMany({ where, select: { ...publicSelect, id: true } });
    const rank = new Map(ids.map((id, i) => [id, i]));
    rows.sort((a, b) => {
      if (a.isBuildemicsResearcher !== b.isBuildemicsResearcher) return a.isBuildemicsResearcher ? -1 : 1;
      return (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0);
    });
    const pageRows = rows.slice(skip, skip + PAGE_SIZE);
    return {
      profiles: pageRows.map(toPublicProfile),
      total: rows.length,
      page: filters.page,
      pageCount: Math.max(1, Math.ceil(rows.length / PAGE_SIZE)),
      searchMode: mode,
    };
  }

  const where = buildDirectoryWhere(filters);
  const [rows, total] = await Promise.all([
    prisma.profile.findMany({ where, select: publicSelect, orderBy: featuredFirst, skip, take: PAGE_SIZE }),
    prisma.profile.count({ where }),
  ]);
  return {
    profiles: rows.map(toPublicProfile),
    total,
    page: filters.page,
    pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    searchMode: "none",
  };
}

/** Every public profile (sitemap, llms.txt, llms-full.txt). */
export async function listAllPublicProfiles(): Promise<PublicProfile[]> {
  const rows = await prisma.profile.findMany({
    where: publicProfileWhere(),
    select: publicSelect,
    orderBy: featuredFirst,
    take: 5000,
  });
  return rows.map(toPublicProfile);
}

export async function listPublicSlugs(): Promise<string[]> {
  const rows = await prisma.profile.findMany({ where: publicProfileWhere(), select: { slug: true }, take: 1000 });
  return rows.map((r) => r.slug);
}

export type Facets = { skills: string[]; subjects: string[]; tags: string[]; grades: number[] };

/** Filter chip options, built from the public DTO so hidden grades never show up. */
export async function getDirectoryFacets(): Promise<Facets> {
  const profiles = await listAllPublicProfiles();
  const count = (values: string[]) => {
    const m = new Map<string, number>();
    for (const v of values) m.set(v, (m.get(v) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k);
  };
  return {
    skills: count(profiles.flatMap((p) => p.skills)).slice(0, 16),
    subjects: count(profiles.flatMap((p) => p.subjects)).slice(0, 12),
    tags: count(profiles.flatMap((p) => p.projects.flatMap((x) => x.tags))).slice(0, 12),
    grades: [...new Set(profiles.map((p) => p.grade).filter((g): g is number => g !== null))].sort((a, b) => a - b),
  };
}

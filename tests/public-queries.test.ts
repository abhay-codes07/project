import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Proves the consent gate at the data layer: a tiny in-memory Prisma fake
 * evaluates the `where` each public function sends. Unconsented or DRAFT
 * profiles must never come back from ANY public function.
 */

type Row = Record<string, unknown> & { id: string; slug: string; directoryConsent: boolean; status: string };

const rows: Row[] = [];
const redirects: { oldSlug: string; profileId: string }[] = [];
const calls: { fn: string; args: Record<string, unknown> }[] = [];

function matches(r: Row, where: unknown): boolean {
  if (!where || typeof where !== "object") return true;
  return Object.entries(where as Record<string, unknown>).every(([k, v]) => {
    if (k === "AND") return (v as unknown[]).every((w) => matches(r, w));
    if (k === "NOT") return !matches(r, v);
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const cond = v as Record<string, unknown>;
      if ("has" in cond) return (r[k] as unknown[]).includes(cond.has);
      if ("in" in cond) return (cond.in as unknown[]).includes(r[k]);
      if ("some" in cond) return true;
      return false;
    }
    return r[k] === v;
  });
}

function pick(r: Row, select?: Record<string, unknown>) {
  if (!select) return r;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(select)) if (v) out[k] = k === "projects" || k === "research" ? [] : r[k];
  return out;
}

vi.mock("@/lib/db/client", () => ({
  prisma: {
    profile: {
      findFirst: vi.fn(async (args) => {
        calls.push({ fn: "findFirst", args });
        const r = rows.find((x) => matches(x, args.where));
        return r ? pick(r, args.select) : null;
      }),
      findMany: vi.fn(async (args) => {
        calls.push({ fn: "findMany", args });
        return rows.filter((x) => matches(x, args.where)).map((r) => pick(r, args.select));
      }),
      count: vi.fn(async (args) => rows.filter((x) => matches(x, args.where)).length),
    },
    slugRedirect: {
      findUnique: vi.fn(async (args) => {
        const r = redirects.find((x) => x.oldSlug === args.where.oldSlug);
        if (!r) return null;
        const p = rows.find((x) => x.id === r.profileId)!;
        return { profile: { slug: p.slug, directoryConsent: p.directoryConsent, status: p.status } };
      }),
    },
  },
}));
vi.mock("@/lib/db/search", () => ({
  searchProfileIds: vi.fn(async () => ({ ids: rows.map((r) => r.id), mode: "keyword" })),
}));

function profile(id: string, consent: boolean, status: "DRAFT" | "PUBLISHED", extra: Partial<Row> = {}): Row {
  return {
    id,
    slug: id,
    directoryConsent: consent,
    status,
    userId: `user-${id}`,
    email: `${id}@example.com`,
    fullName: id,
    headline: null,
    school: null,
    grade: 10,
    location: null,
    bio: null,
    avatarUrl: null,
    skills: ["Python"],
    subjects: [],
    links: [],
    hiddenFields: [],
    isBuildemicsResearcher: false,
    programmeName: null,
    updatedAt: new Date(),
    publishedAt: new Date(),
    ...extra,
  };
}

beforeEach(() => {
  rows.length = 0;
  redirects.length = 0;
  calls.length = 0;
  rows.push(
    profile("visible", true, "PUBLISHED"),
    profile("no-consent", false, "PUBLISHED"),
    profile("draft", true, "DRAFT"),
    profile("neither", false, "DRAFT"),
  );
  redirects.push({ oldSlug: "old-visible", profileId: "visible" }, { oldSlug: "old-hidden", profileId: "no-consent" });
});

describe("public data layer", async () => {
  const pub = await import("@/lib/db/public");
  const hidden = ["no-consent", "draft", "neither"];

  it("getPublicProfileBySlug returns null for unconsented or draft profiles", async () => {
    expect(await pub.getPublicProfileBySlug("visible")).not.toBeNull();
    for (const slug of hidden) expect(await pub.getPublicProfileBySlug(slug)).toBeNull();
  });

  it("listPublicProfiles (browse and search) never returns hidden profiles", async () => {
    const browse = await pub.listPublicProfiles({ page: 1 });
    const search = await pub.listPublicProfiles({ page: 1, q: "python" });
    for (const r of [browse, search]) expect(r.profiles.map((p) => p.slug)).toEqual(["visible"]);
  });

  it("sitemap/llms sources and slugs only include public profiles", async () => {
    expect((await pub.listAllPublicProfiles()).map((p) => p.slug)).toEqual(["visible"]);
    expect(await pub.listPublicSlugs()).toEqual(["visible"]);
    const facets = await pub.getDirectoryFacets();
    expect(facets.grades).toEqual([10]);
  });

  it("old slugs redirect only to public profiles", async () => {
    expect(await pub.resolveSlugRedirect("old-visible")).toBe("visible");
    expect(await pub.resolveSlugRedirect("old-hidden")).toBeNull();
  });

  it("every public query uses an explicit select without email or userId", async () => {
    await pub.getPublicProfileBySlug("visible");
    await pub.listPublicProfiles({ page: 1 });
    await pub.listAllPublicProfiles();
    for (const c of calls) {
      expect(c.args.select).toBeDefined();
      expect(c.args.select).not.toHaveProperty("email");
      expect(c.args.select).not.toHaveProperty("userId");
    }
    const dto = await pub.getPublicProfileBySlug("visible");
    expect(JSON.stringify(dto)).not.toContain("@example.com");
  });
});

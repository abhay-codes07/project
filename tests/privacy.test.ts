import { describe, expect, it } from "vitest";
import {
  buildSearchText,
  isHideableKey,
  publicProfileWhere,
  toPublicProfile,
  type ProfileRowForPublic,
} from "@/lib/privacy/public-profile";
import { buildDirectoryWhere, parseDirectoryParams } from "@/lib/privacy/directory-query";
import { profilePageJsonLd } from "@/lib/seo/jsonld";
import { profileMarkdown } from "@/lib/seo/markdown";

function row(over: Partial<ProfileRowForPublic> & Record<string, unknown> = {}): ProfileRowForPublic {
  return {
    slug: "test-student",
    fullName: "Test Student",
    headline: "Builds things",
    school: "Secret School",
    grade: 11,
    location: "Pune",
    bio: "Bio",
    avatarUrl: null,
    skills: ["Python"],
    subjects: ["Biology"],
    links: [
      { label: "GitHub", url: "https://github.com/x" },
      { label: "Private", url: "https://private.example.com" },
    ],
    hiddenFields: [],
    isBuildemicsResearcher: false,
    programmeName: "Hidden programme",
    updatedAt: new Date("2026-12-01T00:00:00Z"),
    publishedAt: new Date("2026-12-01T00:00:00Z"),
    projects: [],
    research: [],
    ...over,
  } as ProfileRowForPublic;
}

describe("publicProfileWhere", () => {
  it("is exactly consent = true AND status = PUBLISHED", () => {
    expect(publicProfileWhere()).toEqual({ directoryConsent: true, status: "PUBLISHED" });
  });
});

describe("toPublicProfile", () => {
  it("never contains email, userId, ids or internal fields even if the row has them", () => {
    const dto = toPublicProfile(
      row({ email: "kid@example.com", userId: "u1", id: "p1", embedding: [1], role: "ADMIN", hiddenFields: [] }),
    );
    const json = JSON.stringify(dto);
    expect(json).not.toContain("kid@example.com");
    expect(dto).not.toHaveProperty("email");
    expect(dto).not.toHaveProperty("userId");
    expect(dto).not.toHaveProperty("id");
    expect(dto).not.toHaveProperty("hiddenFields");
    expect(dto).not.toHaveProperty("embedding");
  });

  it("drops hidden school, grade, location and individual links", () => {
    const dto = toPublicProfile(row({ hiddenFields: ["school", "grade", "location", "link:1"] }));
    expect(dto.school).toBeNull();
    expect(dto.grade).toBeNull();
    expect(dto.location).toBeNull();
    expect(dto.links).toEqual([{ label: "GitHub", url: "https://github.com/x" }]);
    expect(JSON.stringify(dto)).not.toContain("Secret School");
    expect(JSON.stringify(dto)).not.toContain("private.example.com");
  });

  it("hidden fields never reach JSON-LD, Markdown or search text", () => {
    const dto = toPublicProfile(row({ hiddenFields: ["school", "link:1"] }));
    const ld = JSON.stringify(profilePageJsonLd(dto, "https://site.test"));
    expect(ld).not.toContain("Secret School");
    expect(ld).not.toContain("alumniOf");
    expect(ld).not.toContain("private.example.com");
    expect(profileMarkdown(dto, "https://site.test")).not.toContain("Secret School");
    expect(buildSearchText(dto)).not.toContain("Secret School");
  });

  it("drops non-https links and shows programme only for researchers", () => {
    const dto = toPublicProfile(
      row({
        links: [
          { label: "x", url: "javascript:alert(1)" },
          { label: "y", url: "http://a.com" },
        ],
      }),
    );
    expect(dto.links).toEqual([]);
    expect(dto.programmeName).toBeNull();
  });
});

describe("hideable keys", () => {
  it("accepts only known keys", () => {
    expect(isHideableKey("school")).toBe(true);
    expect(isHideableKey("link:3")).toBe(true);
    expect(isHideableKey("email")).toBe(false);
    expect(isHideableKey("isBuildemicsResearcher")).toBe(false);
  });
});

describe("directory query", () => {
  it("always includes the consent rule", () => {
    const w = buildDirectoryWhere(parseDirectoryParams({ skill: "Python" }));
    expect(w.AND[0]).toEqual(publicProfileWhere());
  });

  it("grade filter excludes students who hid their grade (no leak through filtering)", () => {
    const w = buildDirectoryWhere(parseDirectoryParams({ grade: "11" }));
    expect(w.AND).toContainEqual({ NOT: { hiddenFields: { has: "grade" } } });
  });

  it("ignores invalid or unknown params", () => {
    const f = parseDirectoryParams({ grade: "99", page: "-3", evil: "1", skill: "x".repeat(500) });
    expect(f).toEqual({
      q: undefined,
      skill: undefined,
      subject: undefined,
      tag: undefined,
      grade: undefined,
      page: 1,
    });
  });
});

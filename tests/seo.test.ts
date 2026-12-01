import { describe, expect, it } from "vitest";
import { safeJsonLd, profilePageJsonLd, directoryJsonLd } from "@/lib/seo/jsonld";
import { mdEscape, profileMarkdown } from "@/lib/seo/markdown";
import { toPublicProfile } from "@/lib/privacy/public-profile";

const base = toPublicProfile({
  slug: "x",
  fullName: "X Student",
  headline: "</script><script>alert(1)</script>",
  school: "School",
  grade: 10,
  location: null,
  bio: null,
  avatarUrl: null,
  skills: ["Python"],
  subjects: [],
  links: [{ label: "GitHub", url: "https://github.com/x" }],
  hiddenFields: [],
  isBuildemicsResearcher: true,
  programmeName: "Fellowship",
  updatedAt: new Date("2026-12-01T00:00:00Z"),
  publishedAt: null,
  projects: [{ title: "P", description: "D", url: null, tags: [] }],
  research: [],
});

describe("safeJsonLd", () => {
  it("keeps a </script> payload inert", () => {
    const out = safeJsonLd({ headline: base.headline });
    expect(out).not.toContain("</script>");
    expect(out).not.toContain("<");
    expect(JSON.parse(out).headline).toBe("</script><script>alert(1)</script>");
  });

  it("escapes the whole profile graph", () => {
    const out = safeJsonLd(profilePageJsonLd(base, "https://s.test"));
    expect(out.toLowerCase()).not.toContain("</script");
  });
});

describe("structured data", () => {
  it("ProfilePage wraps a Person with breadcrumbs, memberOf for researchers", () => {
    const ld = profilePageJsonLd(base, "https://s.test");
    const [page, crumbs] = ld["@graph"];
    expect(page["@type"]).toBe("ProfilePage");
    const person = (page as { mainEntity: Record<string, unknown> }).mainEntity;
    expect(person["@type"]).toBe("Person");
    expect(person.sameAs).toEqual(["https://github.com/x"]);
    expect(person.memberOf).toBeDefined();
    expect(person.alumniOf).toEqual({ "@type": "EducationalOrganization", name: "School" });
    expect(crumbs["@type"]).toBe("BreadcrumbList");
  });

  it("directory ItemList has absolute profile URLs", () => {
    const l = directoryJsonLd([base], "https://s.test");
    expect(l.itemListElement[0].url).toBe("https://s.test/students/x");
  });
});

describe("markdown", () => {
  it("escapes markdown control characters", () => {
    expect(mdEscape("# [x](javascript:1)")).toBe("\\# \\[x\\]\\(javascript:1\\)");
    const md = profileMarkdown(base, "https://s.test");
    expect(md.startsWith("# X Student")).toBe(true);
    expect(md).toContain("Buildemics Researcher");
  });
});

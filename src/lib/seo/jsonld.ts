import type { PublicProfile } from "@/lib/privacy/public-profile";

/**
 * Serialise JSON-LD for a <script type="application/ld+json"> tag.
 * Escaping "<" stops a value like "</script><script>…" from closing the tag.
 * Every JSON-LD script in the app MUST go through this function.
 */
export function safeJsonLd(obj: unknown): string {
  return JSON.stringify(obj)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(LINE_SEP, "\\u2028")
    .replace(PARA_SEP, "\\u2029");
}

const LINE_SEP = new RegExp(String.fromCharCode(0x2028), "g");
const PARA_SEP = new RegExp(String.fromCharCode(0x2029), "g");

export const ORG = { "@type": "Organization", name: "Buildemics", url: "https://buildemics.com" } as const;

/** Built only from the public DTO, so hidden fields can never appear. */
export function profilePageJsonLd(p: PublicProfile, site: string) {
  const url = `${site}/students/${p.slug}`;
  const sameAs = p.links.map((l) => l.url);
  const works = [
    ...p.projects.map((x) => ({
      "@type": "CreativeWork",
      name: x.title,
      abstract: x.description || undefined,
      url: x.url ?? undefined,
      keywords: x.tags.length ? x.tags.join(", ") : undefined,
    })),
    ...p.research.map((x) => ({
      "@type": "ScholarlyArticle",
      name: x.title,
      abstract: x.summary || undefined,
      url: x.url ?? undefined,
      datePublished: x.year ? String(x.year) : undefined,
    })),
  ];
  const person = {
    "@type": "Person",
    "@id": `${url}#person`,
    name: p.fullName,
    description: p.headline ?? undefined,
    url,
    image: `${site}/students/${p.slug}/opengraph-image`,
    knowsAbout: p.skills.length ? [...p.skills, ...p.subjects] : undefined,
    alumniOf: p.school ? { "@type": "EducationalOrganization", name: p.school } : undefined,
    homeLocation: p.location ? { "@type": "Place", name: p.location } : undefined,
    sameAs: sameAs.length ? sameAs : undefined,
    memberOf: p.isBuildemicsResearcher
      ? {
          "@type": "OrganizationRole",
          memberOf: ORG,
          roleName: p.programmeName ? `Buildemics Researcher, ${p.programmeName}` : "Buildemics Researcher",
        }
      : undefined,
    subjectOf: works.length ? works : undefined,
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfilePage",
        "@id": url,
        url,
        name: `${p.fullName} | Buildemics Student Directory`,
        dateCreated: p.publishedAt ?? undefined,
        dateModified: p.updatedAt,
        mainEntity: person,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: site },
          { "@type": "ListItem", position: 2, name: "Students", item: `${site}/students` },
          { "@type": "ListItem", position: 3, name: p.fullName, item: url },
        ],
      },
    ],
  };
}

export function directoryJsonLd(profiles: PublicProfile[], site: string, offset = 0) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Buildemics Student Directory",
    url: `${site}/students`,
    numberOfItems: profiles.length,
    itemListElement: profiles.map((p, i) => ({
      "@type": "ListItem",
      position: offset + i + 1,
      url: `${site}/students/${p.slug}`,
      name: p.fullName,
    })),
  };
}

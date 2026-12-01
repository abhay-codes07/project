import type { MetadataRoute } from "next";
import { listAllPublicProfiles } from "@/lib/db/public";
import { siteUrl } from "@/env";

export const revalidate = 3600;

/** Consented + published profiles only (via publicProfileWhere). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const profiles = await listAllPublicProfiles();
  const latest = profiles.reduce((m, p) => (p.updatedAt > m ? p.updatedAt : m), "1970-01-01T00:00:00.000Z");
  return [
    { url: siteUrl, lastModified: latest, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl}/students`, lastModified: latest, changeFrequency: "daily", priority: 0.9 },
    ...profiles.map((p) => ({
      url: `${siteUrl}/students/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: "weekly" as const,
      priority: p.isBuildemicsResearcher ? 0.8 : 0.7,
    })),
  ];
}

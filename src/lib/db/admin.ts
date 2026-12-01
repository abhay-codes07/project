import "server-only";
import { prisma } from "./client";

/** Admin-only data access. Callers MUST have passed requireAdmin()/assertAdmin(). */

export async function listProfilesForAdmin() {
  return prisma.profile.findMany({
    select: {
      id: true,
      fullName: true,
      slug: true,
      status: true,
      directoryConsent: true,
      isBuildemicsResearcher: true,
      researcherSince: true,
      programmeName: true,
      updatedAt: true,
    },
    orderBy: [{ isBuildemicsResearcher: "desc" }, { updatedAt: "desc" }],
    take: 500,
  });
}

/** The only write path for isBuildemicsResearcher / programmeName. */
export async function setResearcherFlag(profileId: string, isResearcher: boolean, programmeName: string | null) {
  const current = await prisma.profile.findUnique({
    where: { id: profileId },
    select: { isBuildemicsResearcher: true },
  });
  if (!current) return null;
  return prisma.profile.update({
    where: { id: profileId },
    data: {
      isBuildemicsResearcher: isResearcher,
      programmeName: isResearcher ? programmeName : null,
      // Audit timestamp: set when the badge is granted, cleared when removed.
      researcherSince: isResearcher ? (current.isBuildemicsResearcher ? undefined : new Date()) : null,
    },
    select: { slug: true },
  });
}

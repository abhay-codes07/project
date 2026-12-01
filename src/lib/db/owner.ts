import "server-only";
import type { Prisma } from "@prisma/client";
import { del } from "@vercel/blob";
import { prisma } from "./client";
import { slugify, slugWithSuffix } from "@/lib/slug";
import { buildSearchText, toPublicProfile } from "@/lib/privacy/public-profile";
import type { EditableProfile } from "@/lib/validation/profile";
import type { DraftData } from "@/lib/ai/postprocess";

/**
 * Data access for the signed-in student's OWN data. Every function takes the
 * userId from the verified session (passed in by the caller), never from the
 * request body, so one student can never touch another student's rows.
 */

export type DashboardStatus = "DRAFT" | "PUBLISHED" | "HIDDEN";

export async function getOwnDashboard(userId: string) {
  const [profile, draft] = await Promise.all([
    prisma.profile.findUnique({
      where: { userId },
      select: {
        id: true,
        slug: true,
        status: true,
        directoryConsent: true,
        consentUpdatedAt: true,
        fullName: true,
        publishedAt: true,
        isBuildemicsResearcher: true,
        updatedAt: true,
      },
    }),
    prisma.profileDraft.findUnique({ where: { userId }, select: { data: true, model: true, updatedAt: true } }),
  ]);
  const status: DashboardStatus = !profile
    ? "DRAFT"
    : profile.status === "PUBLISHED"
      ? profile.directoryConsent
        ? "PUBLISHED"
        : "HIDDEN"
      : "DRAFT";
  return { profile, draft: draft ? { ...draft, data: draft.data as unknown as DraftData } : null, status };
}

type Tx = Prisma.TransactionClient;

async function slugTaken(tx: Tx, slug: string, profileId: string | null): Promise<boolean> {
  const [p, r] = await Promise.all([
    tx.profile.findFirst({ where: { slug, ...(profileId ? { NOT: { id: profileId } } : {}) }, select: { id: true } }),
    tx.slugRedirect.findFirst({
      where: { oldSlug: slug, ...(profileId ? { NOT: { profileId } } : {}) },
      select: { oldSlug: true },
    }),
  ]);
  return !!p || !!r;
}

export async function allocateSlug(tx: Tx, name: string, profileId: string | null): Promise<string> {
  const base = slugify(name);
  if (!(await slugTaken(tx, base, profileId))) return base;
  for (let i = 0; i < 6; i++) {
    const candidate = slugWithSuffix(base);
    if (!(await slugTaken(tx, candidate, profileId))) return candidate;
  }
  throw new Error("could not allocate slug");
}

/** Creates the student's (private, DRAFT, unconsented) profile row if missing. */
export async function ensureProfile(userId: string, fallbackName: string | null | undefined) {
  const existing = await prisma.profile.findUnique({ where: { userId }, select: { id: true, slug: true } });
  if (existing) return existing;
  return prisma.$transaction(async (tx) => {
    const fullName = (fallbackName ?? "").trim().slice(0, 80) || "Student";
    const slug = await allocateSlug(tx, fullName === "Student" ? "student" : fullName, null);
    return tx.profile.create({
      data: { userId, slug, fullName, skills: [], subjects: [], hiddenFields: [], links: [] },
      select: { id: true, slug: true },
    });
  });
}

export async function setConsent(userId: string, consent: boolean) {
  await ensureProfile(userId, null);
  return prisma.profile.update({
    where: { userId },
    data: { directoryConsent: consent, consentUpdatedAt: new Date() },
    select: { slug: true, directoryConsent: true },
  });
}

export async function saveDraft(userId: string, data: DraftData, model: string) {
  const json = data as unknown as Prisma.InputJsonValue;
  await prisma.profileDraft.upsert({
    where: { userId },
    create: { userId, data: json, model },
    update: { data: json, model },
  });
}

export async function recordUpload(
  userId: string,
  u: { kind: "RESUME" | "PROJECT_FILE"; blobUrl: string; mimeType: string; sizeBytes: number },
) {
  await prisma.upload.create({ data: { userId, ...u } });
}

export type PublishResult =
  { ok: true; slug: string; profileId: string; searchText: string } | { ok: false; code: "NO_CONSENT" | "NO_PROFILE" };

/**
 * Copy the reviewed draft into the live profile in ONE transaction. Requires
 * consent. Renaming changes the slug and keeps the old one as a redirect.
 * Only student-editable fields are written (the input is already validated by
 * the strict schema); admin fields are never touched here.
 */
export async function publishProfile(userId: string, p: EditableProfile): Promise<PublishResult> {
  return prisma.$transaction(async (tx) => {
    const current = await tx.profile.findUnique({
      where: { userId },
      select: { id: true, slug: true, fullName: true, directoryConsent: true, publishedAt: true },
    });
    if (!current) return { ok: false as const, code: "NO_PROFILE" as const };
    if (!current.directoryConsent) return { ok: false as const, code: "NO_CONSENT" as const };

    let slug = current.slug;
    const wantBase = slugify(p.fullName);
    if (wantBase !== slugify(current.fullName) || !current.slug.startsWith(wantBase)) {
      // Renamed back to an earlier name of the same profile? Reuse that slug.
      const own = await tx.slugRedirect.findFirst({
        where: { profileId: current.id, oldSlug: wantBase },
        select: { oldSlug: true },
      });
      slug = own ? own.oldSlug : await allocateSlug(tx, p.fullName, current.id);
      if (slug !== current.slug) {
        if (own) await tx.slugRedirect.delete({ where: { oldSlug: own.oldSlug } });
        if (current.publishedAt) {
          await tx.slugRedirect.upsert({
            where: { oldSlug: current.slug },
            create: { oldSlug: current.slug, profileId: current.id },
            update: { profileId: current.id },
          });
        }
      }
    }

    await tx.project.deleteMany({ where: { profileId: current.id } });
    await tx.researchItem.deleteMany({ where: { profileId: current.id } });

    const updated = await tx.profile.update({
      where: { id: current.id },
      data: {
        slug,
        fullName: p.fullName,
        headline: p.headline,
        school: p.school,
        grade: p.grade,
        location: p.location,
        bio: p.bio,
        skills: p.skills,
        subjects: p.subjects,
        links: p.links,
        hiddenFields: p.hiddenFields,
        status: "PUBLISHED",
        publishedAt: current.publishedAt ?? new Date(),
        projects: { create: p.projects.map((x, i) => ({ ...x, order: i })) },
        research: { create: p.research.map((x, i) => ({ ...x, order: i })) },
      },
      select: {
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
        projects: { select: { title: true, description: true, url: true, tags: true }, orderBy: { order: "asc" } },
        research: {
          select: { title: true, summary: true, mentor: true, year: true, url: true },
          orderBy: { order: "asc" },
        },
      },
    });

    // Search text is built from the PUBLIC view, so hidden fields are never searchable.
    const searchText = buildSearchText(toPublicProfile(updated));
    await tx.profile.update({ where: { id: current.id }, data: { searchText } });

    return { ok: true as const, slug, profileId: current.id, searchText };
  });
}

export async function unpublishProfile(userId: string) {
  return prisma.profile.update({ where: { userId }, data: { status: "DRAFT" }, select: { slug: true } });
}

/** Erases uploads in Blob storage, then the user row (profile, drafts, sessions cascade). */
export async function deleteAccount(userId: string) {
  const uploads = await prisma.upload.findMany({ where: { userId }, select: { blobUrl: true } });
  if (uploads.length) await del(uploads.map((u) => u.blobUrl));
  await prisma.user.delete({ where: { id: userId } });
}

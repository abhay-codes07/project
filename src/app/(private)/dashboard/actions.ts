"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { assertUser } from "@/lib/auth/guards";
import { signOut } from "@/lib/auth/auth";
import { safeAction, zodFailure, type ActionResult } from "@/lib/action-result";
import { consentSchema, editableProfileSchema, type EditableProfileInput } from "@/lib/validation/profile";
import { optionalHttpsUrl, text, multilineText } from "@/lib/validation/sanitize";
import {
  deleteAccount,
  ensureProfile,
  getOwnDashboard,
  publishProfile,
  recordUpload,
  saveDraft,
  setConsent,
  unpublishProfile,
} from "@/lib/db/owner";
import { storeEmbedding } from "@/lib/db/search";
import { sniffType, type SniffedType } from "@/lib/upload/magic";
import { deleteBlob, ownedBlobPathname, readPrivateBlob } from "@/lib/upload/blob";
import { extractProfile, regenerateHeadline, type ProjectFile } from "@/lib/ai/extract";
import { embedText } from "@/lib/ai/embed";
import { emptyDraft, type DraftData } from "@/lib/ai/postprocess";
import { formatRetry, rateLimit } from "@/lib/ratelimit";
import { revalidatePublic } from "@/lib/revalidate";
import { revalidatePath } from "next/cache";

// ---------- Consent ----------

export async function setConsentAction(input: unknown): Promise<ActionResult<{ consent: boolean }>> {
  return safeAction("setConsent", async () => {
    const user = await assertUser(); // acting user always from the session
    const { consent } = consentSchema.parse(input);
    const p = await setConsent(user.id, consent);
    revalidatePublic();
    revalidatePath("/dashboard");
    return { ok: true, data: { consent: p.directoryConsent } };
  });
}

// ---------- Upload + AI extraction ----------

const blobUrl = z.string().url().max(600);
const projectSubmission = z
  .object({
    title: text(120).pipe(z.string().min(1, "Project title required")),
    description: multilineText(500),
    url: optionalHttpsUrl,
    fileUrl: blobUrl.nullish(),
  })
  .strict();
const extractPayload = z
  .object({
    resumeUrl: blobUrl.nullish(),
    projects: z.array(projectSubmission).max(10).default([]),
  })
  .strict();

/**
 * Reads an uploaded blob, verifies ownership and the REAL type (magic bytes),
 * records it, and deletes it if it fails the check.
 */
async function loadUpload(
  userId: string,
  url: string,
  allowed: SniffedType[],
  kind: "RESUME" | "PROJECT_FILE",
): Promise<{ ok: true; bytes: Uint8Array; type: SniffedType } | { ok: false; error: string }> {
  if (!ownedBlobPathname(url, userId)) return { ok: false, error: "That upload doesn't belong to your account." };
  const bytes = await readPrivateBlob(url);
  if (!bytes) {
    await deleteBlob(url);
    return { ok: false, error: "Files must be 5 MB or smaller." };
  }
  const type = sniffType(bytes);
  if (!type || !allowed.includes(type)) {
    await deleteBlob(url);
    return {
      ok: false,
      error: allowed.length === 1 ? "Please upload a PDF file." : "Please upload a PDF, PNG or JPG file.",
    };
  }
  await recordUpload(userId, { kind, blobUrl: url, mimeType: type, sizeBytes: bytes.byteLength });
  return { ok: true, bytes, type };
}

export async function uploadAndExtractAction(input: unknown): Promise<ActionResult<{ gaps: string[] }>> {
  return safeAction("uploadAndExtract", async () => {
    const user = await assertUser();
    const parsed = extractPayload.safeParse(input);
    if (!parsed.success) return zodFailure(parsed.error);
    const { resumeUrl, projects } = parsed.data;

    if (!resumeUrl && projects.length === 0) {
      return { ok: false, error: "Add a resume PDF or at least one project." };
    }

    const ai = await rateLimit("aiGeneration", user.id);
    if (!ai.success)
      return { ok: false, error: `AI drafting limit reached (5 per hour). ${formatRetry(ai.retryAfterSec)}` };

    let resumeBytes: Uint8Array | undefined;
    if (resumeUrl) {
      const r = await loadUpload(user.id, resumeUrl, ["application/pdf"], "RESUME");
      if (!r.ok) return { ok: false, error: `Resume: ${r.error}`, fieldErrors: { resume: r.error } };
      resumeBytes = r.bytes;
    }

    const projectFiles: ProjectFile[] = [];
    for (const p of projects) {
      if (!p.fileUrl) continue;
      const r = await loadUpload(user.id, p.fileUrl, ["application/pdf", "image/png", "image/jpeg"], "PROJECT_FILE");
      if (!r.ok) return { ok: false, error: `Project "${p.title}": ${r.error}` };
      projectFiles.push({ title: p.title, bytes: r.bytes, type: r.type as ProjectFile["type"] });
    }

    await ensureProfile(user.id, user.name);
    const result = await extractProfile({
      resume: resumeBytes,
      projects: projects.map(({ title, description, url }) => ({ title, description, url })),
      projectFiles,
    });
    if (!result.ok) return { ok: false, error: result.message };

    await saveDraft(user.id, result.draft, result.model);
    revalidatePath("/dashboard");
    return { ok: true, data: { gaps: result.draft.gaps } };
  });
}

/** Start a blank draft without AI (fill everything by hand). */
export async function startBlankDraftAction(): Promise<ActionResult> {
  return safeAction("startBlankDraft", async () => {
    const user = await assertUser();
    await ensureProfile(user.id, user.name);
    const draft = emptyDraft({ resume: false, projects: 0, vision: false }, []);
    draft.profile.fullName = user.name ?? "";
    await saveDraft(user.id, draft, "manual");
    revalidatePath("/dashboard");
    return { ok: true, data: undefined };
  });
}

// ---------- Review, save, publish ----------

async function updateDraftProfile(userId: string, profile: EditableProfileInput) {
  const { draft } = await getOwnDashboard(userId);
  const base: DraftData = draft?.data ?? emptyDraft({ resume: false, projects: 0, vision: false }, []);
  await saveDraft(userId, { ...base, profile }, draft?.model ?? "manual");
}

export async function saveReviewAction(input: unknown): Promise<ActionResult> {
  return safeAction("saveReview", async () => {
    const user = await assertUser();
    const parsed = editableProfileSchema.safeParse(input); // .strict(): unknown keys are rejected
    if (!parsed.success) return zodFailure(parsed.error);
    await updateDraftProfile(user.id, parsed.data);
    return { ok: true, data: undefined };
  });
}

export async function publishAction(input: unknown): Promise<ActionResult<{ slug: string }>> {
  return safeAction("publish", async () => {
    const user = await assertUser();
    const parsed = editableProfileSchema.safeParse(input);
    if (!parsed.success) return zodFailure(parsed.error);

    await ensureProfile(user.id, user.name);
    const res = await publishProfile(user.id, parsed.data);
    if (!res.ok) {
      return {
        ok: false,
        error: res.code === "NO_CONSENT" ? "Turn on directory consent to publish." : "Profile not found.",
      };
    }
    await updateDraftProfile(user.id, parsed.data);

    // Embedding for semantic search; never blocks publishing.
    try {
      await storeEmbedding(res.profileId, await embedText(res.searchText));
    } catch {
      console.warn("[publish] embedding skipped");
    }

    revalidatePublic();
    revalidatePath("/dashboard");
    return { ok: true, data: { slug: res.slug } };
  });
}

export async function unpublishAction(): Promise<ActionResult> {
  return safeAction("unpublish", async () => {
    const user = await assertUser();
    await unpublishProfile(user.id);
    revalidatePublic();
    revalidatePath("/dashboard");
    return { ok: true, data: undefined };
  });
}

export async function regenerateHeadlineAction(input: unknown): Promise<ActionResult<{ headline: string | null }>> {
  return safeAction("regenerateHeadline", async () => {
    const user = await assertUser();
    const parsed = editableProfileSchema.safeParse(input);
    if (!parsed.success) return zodFailure(parsed.error);
    const rl = await rateLimit("aiGeneration", user.id); // counts toward the AI limit
    if (!rl.success) return { ok: false, error: `AI limit reached (5 per hour). ${formatRetry(rl.retryAfterSec)}` };
    try {
      return { ok: true, data: { headline: await regenerateHeadline(parsed.data) } };
    } catch {
      return { ok: false, error: "The AI service is busy. Please try again in a minute." };
    }
  });
}

// ---------- Account ----------

export async function deleteAccountAction(input: unknown): Promise<ActionResult> {
  const res = await safeAction("deleteAccount", async () => {
    const user = await assertUser();
    z.object({ confirm: z.literal("DELETE") })
      .strict()
      .parse(input);
    await deleteAccount(user.id);
    revalidatePublic();
    return { ok: true, data: undefined };
  });
  if (res.ok) redirect("/?deleted=1");
  return res;
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}

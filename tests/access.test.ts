import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Access control on Server Actions: signed-out requests are rejected, a
 * student can't call the admin action, and the acting user always comes from
 * the session (never from the request body).
 */

let session: { user: { id: string; role: "STUDENT" | "ADMIN"; email: string } } | null = null;
const setConsent = vi.fn(async (_userId: string, consent: boolean) => ({ slug: "s", directoryConsent: consent }));
const setResearcherFlag = vi.fn(async () => ({ slug: "s" }));
const publishProfile = vi.fn();

vi.mock("@/lib/auth/auth", () => ({ auth: async () => session, signOut: vi.fn(), signIn: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/db/owner", () => ({
  setConsent: (...a: [string, boolean]) => setConsent(...a),
  publishProfile: (...a: unknown[]) => publishProfile(...a),
  ensureProfile: vi.fn(),
  getOwnDashboard: vi.fn(async () => ({ draft: null })),
  saveDraft: vi.fn(),
  recordUpload: vi.fn(),
  unpublishProfile: vi.fn(),
  deleteAccount: vi.fn(),
}));
vi.mock("@/lib/db/admin", () => ({ setResearcherFlag: (...a: unknown[]) => setResearcherFlag(...(a as [])) }));
vi.mock("@/lib/db/search", () => ({ storeEmbedding: vi.fn() }));
vi.mock("@/lib/ai/embed", () => ({ embedText: vi.fn() }));
vi.mock("@/lib/ai/extract", () => ({ extractProfile: vi.fn(), regenerateHeadline: vi.fn() }));

const student = { user: { id: "student-1", role: "STUDENT" as const, email: "s@example.com" } };
const admin = { user: { id: "admin-1", role: "ADMIN" as const, email: "a@example.com" } };

beforeEach(() => {
  session = null;
  vi.clearAllMocks();
});

describe("server action guards", async () => {
  const dash = await import("@/app/(private)/dashboard/actions");
  const adminActions = await import("@/app/admin/actions");

  it("rejects a signed-out request to a dashboard action", async () => {
    const r = await dash.setConsentAction({ consent: true });
    expect(r).toEqual({ ok: false, error: "Please sign in again." });
    expect(setConsent).not.toHaveBeenCalled();
  });

  it("rejects a student calling the admin action", async () => {
    session = student;
    const r = await adminActions.setResearcherAction({
      profileId: "p1",
      isBuildemicsResearcher: true,
      programmeName: null,
    });
    expect(r.ok).toBe(false);
    expect(setResearcherFlag).not.toHaveBeenCalled();
  });

  it("allows an admin to set the researcher flag", async () => {
    session = admin;
    const r = await adminActions.setResearcherAction({
      profileId: "p1",
      isBuildemicsResearcher: true,
      programmeName: "Fellows",
    });
    expect(r.ok).toBe(true);
    expect(setResearcherFlag).toHaveBeenCalledWith("p1", true, "Fellows");
  });

  it("uses the session user, and rejects a userId smuggled in the body", async () => {
    session = student;
    expect((await dash.setConsentAction({ consent: true })).ok).toBe(true);
    expect(setConsent).toHaveBeenCalledWith("student-1", true);
    const r = await dash.setConsentAction({ consent: true, userId: "victim" });
    expect(r.ok).toBe(false);
    expect(setConsent).toHaveBeenCalledTimes(1);
  });

  it("rejects isBuildemicsResearcher / role sent to publish", async () => {
    session = student;
    const base = { fullName: "Test Student" };
    for (const extra of [{ isBuildemicsResearcher: true }, { role: "ADMIN" }]) {
      const r = await dash.publishAction({ ...base, ...extra });
      expect(r.ok).toBe(false);
    }
    expect(publishProfile).not.toHaveBeenCalled();
  });

  it("publishing with consent off fails with a clear message", async () => {
    session = student;
    publishProfile.mockResolvedValueOnce({ ok: false, code: "NO_CONSENT" });
    const r = await dash.publishAction({ fullName: "Test Student" });
    expect(r).toEqual({ ok: false, error: "Turn on directory consent to publish." });
  });
});

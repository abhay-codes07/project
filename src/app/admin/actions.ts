"use server";

import { assertAdmin } from "@/lib/auth/guards";
import { safeAction, zodFailure, type ActionResult } from "@/lib/action-result";
import { adminResearcherSchema } from "@/lib/validation/profile";
import { setResearcherFlag } from "@/lib/db/admin";
import { revalidatePublic } from "@/lib/revalidate";
import { revalidatePath } from "next/cache";

/** The ONLY endpoint that can write isBuildemicsResearcher / programmeName. */
export async function setResearcherAction(input: unknown): Promise<ActionResult> {
  return safeAction("setResearcher", async () => {
    await assertAdmin(); // checked on the server, every call
    const parsed = adminResearcherSchema.safeParse(input);
    if (!parsed.success) return zodFailure(parsed.error);
    const { profileId, isBuildemicsResearcher, programmeName } = parsed.data;
    const updated = await setResearcherFlag(profileId, isBuildemicsResearcher, programmeName);
    if (!updated) return { ok: false, error: "Profile not found." };
    revalidatePublic();
    revalidatePath("/admin");
    return { ok: true, data: undefined };
  });
}

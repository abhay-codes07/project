import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { getOwnDashboard } from "@/lib/db/owner";
import { ReviewForm } from "./review-form";

export const metadata: Metadata = { title: "Review your profile", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function ReviewPage() {
  const user = await requireUser();
  const { draft, profile, status } = await getOwnDashboard(user.id);
  if (!draft) redirect("/dashboard");

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <h1 className="text-3xl font-semibold">Review &amp; publish</h1>
      <p className="mt-1 text-muted">
        Check and edit every field. Nothing is public until you press Publish
        {profile?.directoryConsent ? "." : ", and publishing needs directory consent turned on."}
      </p>
      <ReviewForm
        initial={draft.data.profile}
        uncertain={draft.data.uncertain}
        gaps={draft.data.gaps}
        consent={profile?.directoryConsent ?? false}
        status={status}
        isResearcher={profile?.isBuildemicsResearcher ?? false}
        slug={profile?.slug ?? null}
      />
    </div>
  );
}

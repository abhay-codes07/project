import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/guards";
import { ensureProfile, getOwnDashboard } from "@/lib/db/owner";
import { ownerTag } from "@/lib/upload/blob";
import { cn } from "@/components/ui";
import { ConsentSwitch } from "./consent-switch";
import { UploadPanel } from "./upload-panel";
import { DeleteAccount } from "./delete-account";
import { signOutAction } from "./actions";

export const metadata: Metadata = { title: "My profile", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
// AI extraction runs inside this route's Server Actions.
export const maxDuration = 60;

const pill = {
  DRAFT: "bg-line text-ink",
  PUBLISHED: "bg-green-100 text-green-900",
  HIDDEN: "bg-amber-100 text-amber-900",
} as const;
const pillLabel = { DRAFT: "Draft", PUBLISHED: "Published", HIDDEN: "Hidden" } as const;

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <li className="rounded-2xl border border-line bg-white p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
            done ? "bg-spark text-white" : "bg-lavender text-spark",
          )}
        >
          {done ? "✓" : n}
        </span>
        <h2 className="text-xl font-semibold">
          <span className="sr-only">Step {n}: </span>
          {title}
        </h2>
      </div>
      <div className="mt-4">{children}</div>
    </li>
  );
}

export default async function DashboardPage() {
  const user = await requireUser();
  await ensureProfile(user.id, user.name);
  const { profile, draft, status } = await getOwnDashboard(user.id);
  const consent = profile?.directoryConsent ?? false;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">My profile</h1>
          <p className="text-sm text-muted">Signed in as {user.email}. Your email is never shown publicly.</p>
        </div>
        <div className="flex items-center gap-3">
          <span className={cn("rounded-full px-3 py-1 text-sm font-medium", pill[status])}>{pillLabel[status]}</span>
          {status === "PUBLISHED" && profile && (
            <Link href={`/students/${profile.slug}`} className="text-sm font-medium text-spark hover:underline">
              View public page ↗
            </Link>
          )}
        </div>
      </div>
      {status === "HIDDEN" && (
        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Your profile is published but hidden, because directory consent is off. Turn it on to show it again.
        </p>
      )}

      <ol className="mt-8 flex flex-col gap-5">
        <Step n={1} title="Consent" done={consent}>
          <ConsentSwitch initial={consent} />
        </Step>
        <Step n={2} title="Upload" done={!!draft}>
          <UploadPanel uploadPrefix={`uploads/${ownerTag(user.id)}`} hasDraft={!!draft} />
        </Step>
        <Step n={3} title="Review & publish" done={status === "PUBLISHED"}>
          {draft ? (
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard/review"
                className="inline-flex min-h-10 items-center rounded-lg bg-spark px-4 text-sm font-medium text-white hover:bg-deep"
              >
                {status === "PUBLISHED" ? "Edit profile" : "Review your draft"}
              </Link>
              <p className="text-sm text-muted">
                {draft.data.uncertain.length
                  ? `${draft.data.uncertain.length} field(s) the AI guessed are highlighted for you to check.`
                  : "Check every field before publishing."}
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted">Upload a resume or projects first, or start from a blank profile.</p>
          )}
        </Step>
      </ol>

      <section className="mt-10 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-start sm:justify-between">
        <form action={signOutAction}>
          <button className="text-sm font-medium text-ink underline-offset-4 hover:underline">Sign out</button>
        </form>
        <DeleteAccount />
      </section>
    </div>
  );
}

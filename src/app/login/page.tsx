import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/guards";
import { signInWithGoogle } from "./actions";
import { MagicLinkForm } from "./magic-link-form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ sent?: string; error?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  if (await getSessionUser()) redirect("/dashboard");
  const sp = await searchParams;

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-20">
      <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
        <h1 className="text-3xl font-semibold">Sign in</h1>
        <p className="mt-2 text-muted">
          Create or edit your Buildemics profile. Nothing is public until you choose to share it.
        </p>
        {sp.error && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
            Sign-in didn&apos;t complete. Please try again.
          </p>
        )}
        {sp.sent ? (
          <p role="status" className="mt-6 rounded-lg bg-lavender p-4">
            Check your inbox: we sent you a sign-in link. It expires in 24 hours.
          </p>
        ) : (
          <>
            <form action={signInWithGoogle} className="mt-6">
              <button className="flex min-h-11 w-full items-center justify-center gap-3 rounded-lg border border-line bg-white px-4 font-medium hover:bg-lavender">
                <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5">
                  <path
                    fill="#4285F4"
                    d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 01-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0012 24z"
                  />
                  <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 010-4.6V6.6H1.3a12 12 0 000 10.8l4-3.1z" />
                  <path
                    fill="#EA4335"
                    d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 001.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"
                  />
                </svg>
                Continue with Google
              </button>
            </form>
            <div className="my-6 flex items-center gap-3 text-sm text-muted">
              <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
            </div>
            <MagicLinkForm />
          </>
        )}
      </div>
    </div>
  );
}

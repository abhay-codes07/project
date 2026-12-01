"use client";

/** Friendly error boundary. Never renders the error message or stack. */
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-3xl font-semibold">Something went wrong</h1>
      <p className="mt-3 text-muted">
        Sorry about that. Please try again; if it keeps happening, come back in a few minutes.
      </p>
      <button
        onClick={reset}
        className="mt-6 rounded-lg bg-spark px-5 py-2.5 text-sm font-medium text-white hover:bg-deep"
      >
        Try again
      </button>
    </div>
  );
}

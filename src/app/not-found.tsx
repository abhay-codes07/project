import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-3xl font-semibold">Page not found</h1>
      <p className="mt-3 text-muted">
        This page doesn&apos;t exist, or the student has chosen not to show their profile publicly.
      </p>
      <Link
        href="/students"
        className="mt-6 inline-block rounded-lg bg-spark px-5 py-2.5 text-sm font-medium text-white hover:bg-deep"
      >
        Browse the directory
      </Link>
    </div>
  );
}

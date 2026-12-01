import Link from "next/link";
import { listPublicProfiles } from "@/lib/db/public";
import { StudentCard } from "@/components/student-bits";

export const revalidate = 3600;

export default async function Home() {
  const { profiles } = await listPublicProfiles({ page: 1 }).catch(() => ({ profiles: [] }));
  const featured = profiles.filter((p) => p.isBuildemicsResearcher).slice(0, 3);

  return (
    <>
      <section className="bg-gradient-to-br from-lilac via-spark to-deep text-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
          <p className="text-sm font-medium uppercase tracking-wider text-lavender">Buildemics</p>
          <h1 className="mt-2 max-w-2xl text-3xl font-semibold leading-tight sm:text-5xl">
            Meet the students building and researching with Buildemics
          </h1>
          <p className="mt-4 max-w-xl text-base text-lavender sm:text-xl">
            A consent-first directory. Every profile is public only because its student chose to share it.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/students"
              className="rounded-lg bg-white px-5 py-3 text-sm font-semibold text-deep hover:bg-lavender"
            >
              Browse students
            </Link>
            <Link
              href="/dashboard"
              className="rounded-lg border border-white/60 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10"
            >
              Create my profile
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12" aria-labelledby="featured-heading">
        <div className="flex items-end justify-between gap-4">
          <h2 id="featured-heading" className="text-xl font-semibold sm:text-3xl">
            Buildemics Researchers
          </h2>
          <Link href="/students" className="text-sm font-medium text-spark underline-offset-4 hover:underline">
            See everyone →
          </Link>
        </div>
        {featured.length ? (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((p) => (
              <StudentCard key={p.slug} p={p} featured />
            ))}
          </ul>
        ) : (
          <p className="mt-6 text-muted">Featured researchers will appear here.</p>
        )}
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            ["Consent first", "Profiles are private by default. Students opt in and can opt out in one click."],
            [
              "AI-drafted, student-approved",
              "Upload a resume or projects. AI drafts a profile; nothing goes live until you review it.",
            ],
            [
              "Readable by AI search",
              "Every profile is server-rendered with structured data so AI assistants can cite it.",
            ],
          ].map(([t, d]) => (
            <div key={t} className="rounded-2xl border border-line bg-white p-5">
              <h3 className="font-semibold">{t}</h3>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

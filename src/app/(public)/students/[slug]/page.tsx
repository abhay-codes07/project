import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { getPublicProfileBySlug, listPublicSlugs, resolveSlugRedirect } from "@/lib/db/public";
import { profilePageJsonLd, safeJsonLd } from "@/lib/seo/jsonld";
import { SLUG_RE } from "@/lib/slug";
import { siteUrl } from "@/env";
import { Avatar, ResearcherBadge } from "@/components/student-bits";
import { ShareButton } from "./share-button";

// ISR: statically generated, refreshed hourly and on every publish/unpublish/
// consent change via revalidatePath. Unknown slugs render on demand.
export const revalidate = 3600;
export const dynamicParams = true;

export async function generateStaticParams() {
  try {
    return (await listPublicSlugs()).map((slug) => ({ slug }));
  } catch {
    return []; // DB unreachable at build: pages render on first request instead.
  }
}

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  if (!SLUG_RE.test(slug) || slug.length > 80) return null;
  return getPublicProfileBySlug(slug);
}

function description(p: NonNullable<Awaited<ReturnType<typeof load>>>): string {
  const parts = [
    p.headline,
    p.skills.length ? `Skills: ${p.skills.slice(0, 5).join(", ")}.` : null,
    p.isBuildemicsResearcher ? "Buildemics Researcher." : null,
  ].filter(Boolean);
  const d = (parts.join(" ") || `${p.fullName} on the Buildemics Student Directory.`).trim();
  return d.length > 155 ? `${d.slice(0, 154).replace(/\s+\S*$/, "")}…` : d;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await load(slug);
  // Defence in depth: anything not public says noindex.
  if (!p) return { title: "Not found", robots: { index: false, follow: false } };
  const title = p.headline ? `${p.fullName} - ${p.headline}` : p.fullName;
  const desc = description(p);
  const url = `/students/${p.slug}`;
  return {
    title: { absolute: `${title} | Buildemics` },
    description: desc,
    alternates: { canonical: url, types: { "text/markdown": `${url}.md` } },
    openGraph: { type: "profile", title, description: desc, url },
    twitter: { card: "summary_large_image", title, description: desc },
  };
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-2xl border border-line bg-white p-5 sm:p-6">
      <h2 id={id} className="text-xl font-semibold">
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

const ext = { target: "_blank", rel: "noopener noreferrer nofollow ugc" } as const;

export default async function ProfilePage({ params }: Props) {
  const { slug } = await params;
  const p = await load(slug);
  if (!p) {
    const to = SLUG_RE.test(slug) ? await resolveSlugRedirect(slug) : null;
    if (to) permanentRedirect(`/students/${to}`);
    notFound();
  }

  return (
    <article className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(profilePageJsonLd(p, siteUrl)) }}
      />
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <ol className="flex flex-wrap gap-1">
          <li>
            <Link href="/" className="hover:text-spark">
              Home
            </Link>{" "}
            /
          </li>
          <li>
            <Link href="/students" className="hover:text-spark">
              Students
            </Link>{" "}
            /
          </li>
          <li aria-current="page" className="text-ink">
            {p.fullName}
          </li>
        </ol>
      </nav>

      <header className="mt-4 rounded-2xl border border-line bg-white p-5 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <Avatar name={p.fullName} seed={p.slug} size={88} />
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-semibold leading-tight sm:text-5xl">{p.fullName}</h1>
            {p.headline && <p className="mt-2 text-base text-ink sm:text-xl">{p.headline}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
              {p.isBuildemicsResearcher && <ResearcherBadge programme={p.programmeName} />}
              {p.isBuildemicsResearcher && p.programmeName && <span>{p.programmeName}</span>}
              {p.school && <span>{p.school}</span>}
              {p.grade !== null && <span>· Grade {p.grade}</span>}
              {p.location && <span>· {p.location}</span>}
            </div>
          </div>
          <ShareButton title={p.fullName} path={`/students/${p.slug}`} />
        </div>
      </header>

      <div className="mt-6 flex flex-col gap-6">
        {p.bio && (
          <Section id="about" title="About">
            <p className="whitespace-pre-line">{p.bio}</p>
          </Section>
        )}

        {p.research.length > 0 && (
          <Section id="research" title="Research">
            <ol className="relative ml-2 border-l-2 border-lilac">
              {p.research.map((r, i) => (
                <li key={i} className="mb-5 ml-5 last:mb-0">
                  <span aria-hidden className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full bg-spark" />
                  <h3 className="font-semibold">{r.title}</h3>
                  <p className="text-sm text-muted">
                    {[r.year, r.mentor ? `Mentor: ${r.mentor}` : null].filter(Boolean).join(" · ")}
                  </p>
                  {r.summary && <p className="mt-1">{r.summary}</p>}
                  {r.url && (
                    <a
                      href={r.url}
                      {...ext}
                      className="mt-1 inline-block text-sm font-medium text-spark hover:underline"
                    >
                      Read more<span className="sr-only"> about {r.title}</span> ↗
                    </a>
                  )}
                </li>
              ))}
            </ol>
          </Section>
        )}

        {p.projects.length > 0 && (
          <Section id="projects" title="Projects">
            <ul className="grid gap-4 sm:grid-cols-2">
              {p.projects.map((x, i) => (
                <li key={i} className="flex flex-col rounded-xl border border-line bg-lavender p-4">
                  <h3 className="font-semibold">{x.title}</h3>
                  {x.description && <p className="mt-1 text-sm">{x.description}</p>}
                  {x.tags.length > 0 && (
                    <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Tags">
                      {x.tags.map((t) => (
                        <li key={t} className="rounded-full bg-white px-2 py-0.5 text-sm">
                          {t}
                        </li>
                      ))}
                    </ul>
                  )}
                  {x.url && (
                    <a href={x.url} {...ext} className="mt-auto pt-3 text-sm font-medium text-spark hover:underline">
                      View project<span className="sr-only">: {x.title}</span> ↗
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {(p.skills.length > 0 || p.subjects.length > 0) && (
          <Section id="skills" title="Skills">
            <ul className="flex flex-wrap gap-2">
              {p.skills.map((s) => (
                <li key={s}>
                  <Link
                    href={`/students?skill=${encodeURIComponent(s)}`}
                    className="inline-flex rounded-full border border-line bg-lavender px-3 py-1 text-sm hover:border-spark"
                  >
                    {s}
                  </Link>
                </li>
              ))}
            </ul>
            {p.subjects.length > 0 && (
              <>
                <h3 className="mt-4 text-sm font-medium text-muted">Subjects</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {p.subjects.map((s) => (
                    <li key={s}>
                      <Link
                        href={`/students?subject=${encodeURIComponent(s)}`}
                        className="inline-flex rounded-full border border-line bg-white px-3 py-1 text-sm hover:border-spark"
                      >
                        {s}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Section>
        )}

        {p.links.length > 0 && (
          <Section id="links" title="Links">
            <ul className="flex flex-col gap-2">
              {p.links.map((l) => (
                <li key={l.url}>
                  <a href={l.url} {...ext} className="font-medium text-spark hover:underline">
                    {l.label} ↗
                  </a>
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>

      <p className="mt-8 text-sm text-muted">
        Last updated{" "}
        {new Date(p.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })} ·{" "}
        <a href={`/students/${p.slug}.md`} className="hover:text-spark">
          Markdown version
        </a>
      </p>
    </article>
  );
}

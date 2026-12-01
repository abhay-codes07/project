"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { EditableProfileInput } from "@/lib/validation/profile";
import { toPublicProfile } from "@/lib/privacy/public-profile";
import { StudentCard } from "@/components/student-bits";
import { Button, cn, ErrorText, Input, Textarea } from "@/components/ui";
import { publishAction, regenerateHeadlineAction, saveReviewAction, unpublishAction } from "../actions";

type LinkRow = { label: string; url: string; hidden: boolean };
type ProjectRow = { title: string; description: string; url: string; tags: string };
type ResearchRow = { title: string; summary: string; mentor: string; year: string; url: string };

type State = {
  fullName: string;
  headline: string;
  school: string;
  grade: string;
  location: string;
  bio: string;
  skills: string[];
  subjects: string[];
  links: LinkRow[];
  projects: ProjectRow[];
  research: ResearchRow[];
  hide: { school: boolean; grade: boolean; location: boolean };
};

function fromInput(p: EditableProfileInput): State {
  const hidden = new Set(p.hiddenFields ?? []);
  return {
    fullName: p.fullName ?? "",
    headline: p.headline ?? "",
    school: p.school ?? "",
    grade: p.grade ? String(p.grade) : "",
    location: p.location ?? "",
    bio: p.bio ?? "",
    skills: p.skills ?? [],
    subjects: p.subjects ?? [],
    links: (p.links ?? []).map((l, i) => ({ label: l.label, url: l.url, hidden: hidden.has(`link:${i}`) })),
    projects: (p.projects ?? []).map((x) => ({
      title: x.title,
      description: x.description ?? "",
      url: x.url ?? "",
      tags: (x.tags ?? []).join(", "),
    })),
    research: (p.research ?? []).map((r) => ({
      title: r.title,
      summary: r.summary ?? "",
      mentor: r.mentor ?? "",
      year: r.year ? String(r.year) : "",
      url: r.url ?? "",
    })),
    hide: { school: hidden.has("school"), grade: hidden.has("grade"), location: hidden.has("location") },
  };
}

/** Exactly the student-editable fields; nothing else is ever sent. */
function toInput(s: State): EditableProfileInput {
  const hiddenFields = [
    ...(s.hide.school ? ["school"] : []),
    ...(s.hide.grade ? ["grade"] : []),
    ...(s.hide.location ? ["location"] : []),
    ...s.links.flatMap((l, i) => (l.hidden ? [`link:${i}`] : [])),
  ];
  return {
    fullName: s.fullName,
    headline: s.headline || null,
    school: s.school || null,
    grade: s.grade ? Number(s.grade) : null,
    location: s.location || null,
    bio: s.bio || null,
    skills: s.skills,
    subjects: s.subjects,
    links: s.links.map(({ label, url }) => ({ label, url })),
    projects: s.projects.map((x) => ({
      title: x.title,
      description: x.description,
      url: x.url || null,
      tags: x.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    })),
    research: s.research.map((r) => ({
      title: r.title,
      summary: r.summary,
      mentor: r.mentor || null,
      year: r.year ? Number(r.year) : null,
      url: r.url || null,
    })),
    hiddenFields,
  };
}

function move<T>(arr: T[], i: number, d: -1 | 1): T[] {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const c = [...arr];
  [c[i], c[j]] = [c[j], c[i]];
  return c;
}

function Guess({ show }: { show: boolean }) {
  if (!show) return null;
  return <p className="mt-1 text-sm font-medium text-deep">AI guessed this - please check</p>;
}

function Field({
  id,
  label,
  uncertain,
  error,
  children,
  aside,
}: {
  id: string;
  label: string;
  uncertain?: boolean;
  error?: string;
  children: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <div className={cn("rounded-xl p-3", uncertain && "bg-lilac/30 ring-1 ring-lilac")}>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {aside}
      </div>
      {children}
      <Guess show={!!uncertain} />
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

function EyeToggle({ hidden, onToggle, what }: { hidden: boolean; onToggle: () => void; what: string }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={hidden}
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm",
        hidden ? "bg-ink text-white" : "text-muted hover:bg-lavender",
      )}
      title={hidden ? `${what} is hidden from the public` : `${what} is public`}
    >
      <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2">
        {hidden ? (
          <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.1A9.8 9.8 0 0112 5c5 0 9 4.5 10 7a13 13 0 01-3.1 4.2M6.1 6.1C3.9 7.5 2.5 9.6 2 12c1 2.5 5 7 10 7a9.6 9.6 0 004.6-1.2" />
        ) : (
          <>
            <path d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12z" />
            <circle cx="12" cy="12" r="3" />
          </>
        )}
      </svg>
      {hidden ? "Hidden" : "Public"}
      <span className="sr-only"> – {what}</span>
    </button>
  );
}

function ChipEditor({
  id,
  values,
  onChange,
  max,
  placeholder,
}: {
  id: string;
  values: string[];
  onChange: (v: string[]) => void;
  max: number;
  placeholder: string;
}) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (v && values.length < max && !values.some((x) => x.toLowerCase() === v.toLowerCase())) onChange([...values, v]);
    setDraft("");
  };
  return (
    <div>
      <ul className="mb-2 flex flex-wrap gap-2">
        {values.map((v) => (
          <li
            key={v}
            className="inline-flex items-center gap-1 rounded-full border border-line bg-white py-0.5 pl-3 pr-1 text-sm"
          >
            {v}
            <button
              type="button"
              onClick={() => onChange(values.filter((x) => x !== v))}
              className="rounded-full px-1.5 text-muted hover:bg-lavender hover:text-ink"
              aria-label={`Remove ${v}`}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <Input
          id={id}
          value={draft}
          maxLength={40}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            }
          }}
        />
        <Button type="button" variant="secondary" onClick={add} disabled={values.length >= max}>
          Add
        </Button>
      </div>
      <p className="mt-1 text-sm text-muted">
        {values.length}/{max}
      </p>
    </div>
  );
}

export function ReviewForm({
  initial,
  uncertain,
  gaps,
  consent,
  status,
  isResearcher,
  slug,
}: {
  initial: EditableProfileInput;
  uncertain: string[];
  gaps: string[];
  consent: boolean;
  status: "DRAFT" | "PUBLISHED" | "HIDDEN";
  isResearcher: boolean;
  slug: string | null;
}) {
  const router = useRouter();
  const [s, setS] = useState<State>(() => fromInput(initial));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [pending, start] = useTransition();
  const [regen, setRegen] = useState(false);
  const u = useMemo(() => new Set(uncertain), [uncertain]);
  const set = (patch: Partial<State>) => setS((x) => ({ ...x, ...patch }));

  // Live preview: the same DTO mapper the public pages use, so hidden fields disappear here too.
  const preview = useMemo(() => {
    const input = toInput(s);
    return toPublicProfile({
      slug: slug ?? "preview",
      fullName: input.fullName || "Your name",
      headline: input.headline ?? null,
      school: input.school ?? null,
      grade: input.grade ?? null,
      location: input.location ?? null,
      bio: input.bio ?? null,
      avatarUrl: null,
      skills: input.skills ?? [],
      subjects: input.subjects ?? [],
      links: input.links ?? [],
      hiddenFields: input.hiddenFields ?? [],
      isBuildemicsResearcher: isResearcher,
      programmeName: null,
      updatedAt: new Date(),
      publishedAt: null,
      projects: [],
      research: [],
    });
  }, [s, slug, isResearcher]);

  function run(kind: "save" | "publish" | "unpublish") {
    setError(undefined);
    setNotice(undefined);
    setFieldErrors({});
    start(async () => {
      const res =
        kind === "save"
          ? await saveReviewAction(toInput(s))
          : kind === "publish"
            ? await publishAction(toInput(s))
            : await unpublishAction();
      if (!res.ok) {
        setError(res.error);
        setFieldErrors(res.fieldErrors ?? {});
        return;
      }
      if (kind === "publish") {
        const d = res.data as { slug: string };
        setNotice("Published! Your profile is live.");
        router.push(`/dashboard?published=${encodeURIComponent(d.slug)}`);
      } else {
        setNotice(kind === "save" ? "Draft saved." : "Unpublished. Your profile is no longer public.");
        router.refresh();
      }
    });
  }

  async function regenerate() {
    setRegen(true);
    setError(undefined);
    const res = await regenerateHeadlineAction(toInput({ ...s, headline: "" }));
    setRegen(false);
    if (res.ok) {
      if (res.data.headline) set({ headline: res.data.headline });
    } else setError(res.error);
  }

  const fe = (k: string) => fieldErrors[k];

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_340px]">
      <form
        className="flex min-w-0 flex-col gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          run("publish");
        }}
      >
        {gaps.length > 0 && (
          <p className="rounded-lg bg-lavender p-3 text-sm">
            {gaps.includes("all") || gaps.includes("partial")
              ? "We could only read part of your document. Please fill in the missing fields."
              : `Please check: ${gaps.join(", ")}.`}
          </p>
        )}

        <section className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-4 sm:p-5">
          <h2 className="px-3 text-xl font-semibold">Basics</h2>
          <Field id="fullName" label="Full name" uncertain={u.has("fullName")} error={fe("fullName")}>
            <Input
              id="fullName"
              value={s.fullName}
              maxLength={80}
              required
              onChange={(e) => set({ fullName: e.target.value })}
            />
          </Field>
          <Field
            id="headline"
            label="Headline (max 90 characters)"
            uncertain={u.has("headline")}
            error={fe("headline")}
            aside={
              <Button
                type="button"
                variant="ghost"
                className="min-h-8 px-2 text-spark"
                onClick={regenerate}
                disabled={regen}
              >
                {regen ? "Writing…" : "↻ Regenerate headline"}
              </Button>
            }
          >
            <Input
              id="headline"
              value={s.headline}
              maxLength={90}
              onChange={(e) => set({ headline: e.target.value })}
            />
          </Field>
          <Field
            id="school"
            label="School"
            uncertain={u.has("school")}
            error={fe("school")}
            aside={
              <EyeToggle
                what="School"
                hidden={s.hide.school}
                onToggle={() => set({ hide: { ...s.hide, school: !s.hide.school } })}
              />
            }
          >
            <Input id="school" value={s.school} maxLength={120} onChange={(e) => set({ school: e.target.value })} />
          </Field>
          <div className="grid gap-2 sm:grid-cols-2">
            <Field
              id="grade"
              label="Grade"
              uncertain={u.has("grade")}
              error={fe("grade")}
              aside={
                <EyeToggle
                  what="Grade"
                  hidden={s.hide.grade}
                  onToggle={() => set({ hide: { ...s.hide, grade: !s.hide.grade } })}
                />
              }
            >
              <select
                id="grade"
                value={s.grade}
                onChange={(e) => set({ grade: e.target.value })}
                className="min-h-10 w-full rounded-lg border border-line bg-lavender px-3 text-base"
              >
                <option value="">Not specified</option>
                {[6, 7, 8, 9, 10, 11, 12].map((g) => (
                  <option key={g} value={g}>
                    Grade {g}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              id="location"
              label="City / country"
              uncertain={u.has("location")}
              error={fe("location")}
              aside={
                <EyeToggle
                  what="Location"
                  hidden={s.hide.location}
                  onToggle={() => set({ hide: { ...s.hide, location: !s.hide.location } })}
                />
              }
            >
              <Input
                id="location"
                value={s.location}
                maxLength={80}
                onChange={(e) => set({ location: e.target.value })}
              />
            </Field>
          </div>
          <Field id="bio" label="About" uncertain={u.has("bio")} error={fe("bio")}>
            <Textarea id="bio" rows={4} value={s.bio} maxLength={600} onChange={(e) => set({ bio: e.target.value })} />
          </Field>
        </section>

        <section className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-4 sm:p-5">
          <h2 className="px-3 text-xl font-semibold">Skills &amp; subjects</h2>
          <Field id="skill-add" label="Skills" uncertain={u.has("skills")} error={fe("skills")}>
            <ChipEditor
              id="skill-add"
              values={s.skills}
              max={12}
              placeholder="Add a skill, e.g. Python"
              onChange={(skills) => set({ skills })}
            />
          </Field>
          <Field id="subject-add" label="Subjects" uncertain={u.has("subjects")} error={fe("subjects")}>
            <ChipEditor
              id="subject-add"
              values={s.subjects}
              max={10}
              placeholder="Add a subject, e.g. Biology"
              onChange={(subjects) => set({ subjects })}
            />
          </Field>
        </section>

        <section
          className={cn(
            "flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 sm:p-5",
            u.has("research") && "ring-1 ring-lilac",
          )}
        >
          <h2 className="text-xl font-semibold">Research</h2>
          <Guess show={u.has("research")} />
          {s.research.map((r, i) => (
            <fieldset key={i} className="flex flex-col gap-2 rounded-xl border border-line bg-chalk p-3">
              <legend className="sr-only">Research item {i + 1}</legend>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-medium">Item {i + 1}</span>
                <span className="flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-8 px-2"
                    onClick={() => set({ research: move(s.research, i, -1) })}
                    aria-label={`Move research item ${i + 1} up`}
                  >
                    ↑
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-8 px-2"
                    onClick={() => set({ research: move(s.research, i, 1) })}
                    aria-label={`Move research item ${i + 1} down`}
                  >
                    ↓
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-8 px-2 text-red-700"
                    onClick={() => set({ research: s.research.filter((_, j) => j !== i) })}
                  >
                    Remove
                  </Button>
                </span>
              </div>
              {(["title", "summary", "mentor", "year", "url"] as const).map((k) => (
                <div key={k}>
                  <label htmlFor={`r-${i}-${k}`} className="text-sm text-muted">
                    {k === "url" ? "Link (https)" : k[0].toUpperCase() + k.slice(1)}
                  </label>
                  {k === "summary" ? (
                    <Textarea
                      id={`r-${i}-${k}`}
                      rows={3}
                      maxLength={500}
                      value={r[k]}
                      onChange={(e) =>
                        set({ research: s.research.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)) })
                      }
                    />
                  ) : (
                    <Input
                      id={`r-${i}-${k}`}
                      type={k === "year" ? "number" : k === "url" ? "url" : "text"}
                      value={r[k]}
                      maxLength={k === "title" ? 160 : 500}
                      onChange={(e) =>
                        set({ research: s.research.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)) })
                      }
                    />
                  )}
                  <ErrorText>{fe(`research.${i}.${k}`)}</ErrorText>
                </div>
              ))}
            </fieldset>
          ))}
          {s.research.length < 10 && (
            <Button
              type="button"
              variant="secondary"
              className="self-start"
              onClick={() =>
                set({ research: [...s.research, { title: "", summary: "", mentor: "", year: "", url: "" }] })
              }
            >
              + Add research
            </Button>
          )}
        </section>

        <section
          className={cn(
            "flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 sm:p-5",
            u.has("projects") && "ring-1 ring-lilac",
          )}
        >
          <h2 className="text-xl font-semibold">Projects</h2>
          <Guess show={u.has("projects")} />
          {s.projects.map((p, i) => (
            <fieldset key={i} className="flex flex-col gap-2 rounded-xl border border-line bg-chalk p-3">
              <legend className="sr-only">Project {i + 1}</legend>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-medium">Project {i + 1}</span>
                <span className="flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-8 px-2"
                    onClick={() => set({ projects: move(s.projects, i, -1) })}
                    aria-label={`Move project ${i + 1} up`}
                  >
                    ↑
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-8 px-2"
                    onClick={() => set({ projects: move(s.projects, i, 1) })}
                    aria-label={`Move project ${i + 1} down`}
                  >
                    ↓
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-8 px-2 text-red-700"
                    onClick={() => set({ projects: s.projects.filter((_, j) => j !== i) })}
                  >
                    Remove
                  </Button>
                </span>
              </div>
              {(["title", "description", "url", "tags"] as const).map((k) => (
                <div key={k}>
                  <label htmlFor={`p-${i}-${k}`} className="text-sm text-muted">
                    {k === "url"
                      ? "Link (https)"
                      : k === "tags"
                        ? "Tags (comma separated)"
                        : k[0].toUpperCase() + k.slice(1)}
                  </label>
                  {k === "description" ? (
                    <Textarea
                      id={`p-${i}-${k}`}
                      rows={3}
                      maxLength={500}
                      value={p[k]}
                      onChange={(e) =>
                        set({ projects: s.projects.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)) })
                      }
                    />
                  ) : (
                    <Input
                      id={`p-${i}-${k}`}
                      type={k === "url" ? "url" : "text"}
                      value={p[k]}
                      maxLength={k === "title" ? 120 : 500}
                      onChange={(e) =>
                        set({ projects: s.projects.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)) })
                      }
                    />
                  )}
                  <ErrorText>{fe(`projects.${i}.${k}`)}</ErrorText>
                </div>
              ))}
            </fieldset>
          ))}
          {s.projects.length < 10 && (
            <Button
              type="button"
              variant="secondary"
              className="self-start"
              onClick={() => set({ projects: [...s.projects, { title: "", description: "", url: "", tags: "" }] })}
            >
              + Add project
            </Button>
          )}
        </section>

        <section
          className={cn(
            "flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 sm:p-5",
            u.has("links") && "ring-1 ring-lilac",
          )}
        >
          <h2 className="text-xl font-semibold">Links</h2>
          <Guess show={u.has("links")} />
          {s.links.map((l, i) => (
            <div
              key={i}
              className="grid gap-2 rounded-xl border border-line bg-chalk p-3 sm:grid-cols-[140px_1fr_auto_auto] sm:items-end"
            >
              <div>
                <label htmlFor={`l-${i}-label`} className="text-sm text-muted">
                  Label
                </label>
                <Input
                  id={`l-${i}-label`}
                  value={l.label}
                  maxLength={60}
                  onChange={(e) =>
                    set({ links: s.links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })
                  }
                />
                <ErrorText>{fe(`links.${i}.label`)}</ErrorText>
              </div>
              <div className="min-w-0">
                <label htmlFor={`l-${i}-url`} className="text-sm text-muted">
                  URL (https)
                </label>
                <Input
                  id={`l-${i}-url`}
                  type="url"
                  value={l.url}
                  maxLength={500}
                  onChange={(e) => set({ links: s.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })}
                />
                <ErrorText>{fe(`links.${i}.url`)}</ErrorText>
              </div>
              <EyeToggle
                what={`Link ${l.label || i + 1}`}
                hidden={l.hidden}
                onToggle={() => set({ links: s.links.map((x, j) => (j === i ? { ...x, hidden: !x.hidden } : x)) })}
              />
              <Button
                type="button"
                variant="ghost"
                className="text-red-700"
                onClick={() => set({ links: s.links.filter((_, j) => j !== i) })}
              >
                Remove
              </Button>
            </div>
          ))}
          {s.links.length < 8 && (
            <Button
              type="button"
              variant="secondary"
              className="self-start"
              onClick={() => set({ links: [...s.links, { label: "", url: "", hidden: false }] })}
            >
              + Add link
            </Button>
          )}
          <p className="text-sm text-muted">Your email is never shown publicly.</p>
        </section>

        <div className="sticky bottom-0 -mx-4 flex flex-col gap-2 border-t border-line bg-chalk/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
          <ErrorText>{error}</ErrorText>
          {notice && (
            <p role="status" className="text-sm font-medium text-green-800">
              {notice}
            </p>
          )}
          {!consent && (
            <p className="text-sm">
              Turn on directory consent to publish.{" "}
              <Link href="/dashboard" className="font-medium text-spark hover:underline">
                Go to consent
              </Link>
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={pending || !consent}>
              {pending ? "Working…" : status === "DRAFT" ? "Publish" : "Publish changes"}
            </Button>
            <Button type="button" variant="secondary" disabled={pending} onClick={() => run("save")}>
              Save draft
            </Button>
            {status !== "DRAFT" && (
              <Button type="button" variant="ghost" disabled={pending} onClick={() => run("unpublish")}>
                Unpublish
              </Button>
            )}
          </div>
        </div>
      </form>

      <aside className="lg:sticky lg:top-6 lg:self-start" aria-label="Live preview">
        <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-muted">Live card preview</h2>
        <ul inert>
          <StudentCard p={preview} featured={isResearcher} />
        </ul>
        <p className="mt-3 text-sm text-muted">This is exactly what the public sees. Hidden fields are removed.</p>
        {(preview.school || preview.location) && (
          <p className="mt-2 text-sm text-muted">
            Profile page also shows: {[preview.school, preview.location].filter(Boolean).join(" · ")}
          </p>
        )}
      </aside>
    </div>
  );
}

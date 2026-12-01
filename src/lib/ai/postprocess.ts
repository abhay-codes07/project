import { editableProfileSchema, type EditableProfileInput } from "@/lib/validation/profile";
import { normaliseSkills } from "./skills";
import { UNCERTAIN_FIELDS, type LlmProfile } from "./schema";

/** What is stored in ProfileDraft.data. */
export type DraftData = {
  profile: EditableProfileInput;
  uncertain: string[];
  /** Fields we could not fill or had to drop; shown to the student. */
  gaps: string[];
  source: { resume: boolean; projects: number; vision: boolean };
};

const SUPERLATIVES =
  /\b(exceptional(ly)?|brilliant|outstanding|passionate|best|world[- ]class|extraordinary|genius|amazing|incredible)\b\s*/gi;

export function truncateWords(s: string, max: number): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const i = cut.lastIndexOf(" ");
  return `${(i > max * 0.6 ? cut.slice(0, i) : cut).replace(/[\s,;:.-]+$/, "")}…`;
}

/** Bare "github.com/x" becomes https; http:, javascript:, data: etc. are dropped. */
export function normaliseUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let s = raw.trim();
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) {
    if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(s)) s = `https://${s}`;
    else return null;
  }
  try {
    const u = new URL(s);
    return u.protocol === "https:" && u.hostname.includes(".") ? u.toString() : null;
  } catch {
    return null;
  }
}

export function validGrade(g: number | null | undefined): number | null {
  return typeof g === "number" && Number.isInteger(g) && g >= 6 && g <= 12 ? g : null;
}

function clean(s: string | null | undefined, max: number): string | null {
  if (!s) return null;
  const t = truncateWords(s.replace(SUPERLATIVES, ""), max);
  return t.length ? t : null;
}

function linkLabel(url: string): string {
  const host = new URL(url).hostname.replace(/^www\./, "");
  if (host.includes("github")) return "GitHub";
  if (host.includes("linkedin")) return "LinkedIn";
  if (host.includes("kaggle")) return "Kaggle";
  if (host.includes("youtube")) return "YouTube";
  return host;
}

/**
 * Turns raw model output into a draft the strict editable schema accepts.
 * Items that still fail validation are dropped and reported in `gaps`.
 */
export function postProcess(raw: LlmProfile, source: DraftData["source"]): DraftData {
  const gaps: string[] = [];

  const links = raw.links
    .map((l) => {
      const url = normaliseUrl(l.url);
      return url ? { label: truncateWords(l.label || linkLabel(url), 60) || linkLabel(url), url } : null;
    })
    .filter((l): l is { label: string; url: string } => l !== null)
    .filter((l, i, arr) => arr.findIndex((x) => x.url === l.url) === i)
    .slice(0, 8);

  const projects = raw.projects
    .filter((p) => p.title?.trim())
    .slice(0, 10)
    .map((p) => ({
      title: truncateWords(p.title, 120),
      description: clean(p.description, 280) ?? "",
      url: normaliseUrl(p.url),
      tags: normaliseSkills(p.tags)
        .slice(0, 8)
        .map((t) => t.slice(0, 30)),
    }));

  const research = raw.research
    .filter((r) => r.title?.trim())
    .slice(0, 10)
    .map((r) => ({
      title: truncateWords(r.title, 160),
      summary: clean(r.summary, 280) ?? "",
      mentor: clean(r.mentor, 100),
      year: typeof r.year === "number" && r.year >= 2000 && r.year <= 2100 ? r.year : null,
      url: normaliseUrl(r.url),
    }));

  const grade = validGrade(raw.grade);
  if (raw.grade !== null && grade === null) gaps.push("grade");

  const profile: EditableProfileInput = {
    fullName: clean(raw.fullName, 80) ?? "",
    headline: clean(raw.headline, 90),
    school: clean(raw.school, 120),
    grade,
    location: clean(raw.location, 80),
    bio: clean(raw.bio, 400),
    skills: normaliseSkills(raw.skills).slice(0, 12),
    subjects: [...new Set(raw.subjects.map((s) => truncateWords(s, 40)).filter(Boolean))].slice(0, 10),
    links,
    projects,
    research,
    hiddenFields: [],
  };
  if (!profile.fullName) gaps.push("fullName");

  // Final check against the same strict schema the save action uses. Drop any
  // list item that still fails rather than failing the whole draft.
  const check = editableProfileSchema.safeParse({ ...profile, fullName: profile.fullName || "xx" });
  if (!check.success) {
    for (const issue of check.error.issues) {
      const [field, index] = issue.path;
      if (
        typeof field === "string" &&
        typeof index === "number" &&
        Array.isArray(profile[field as keyof EditableProfileInput])
      ) {
        (profile[field as "links"] as unknown[])[index] = undefined;
        if (!gaps.includes(field)) gaps.push(field);
      }
    }
    profile.links = (profile.links ?? []).filter(Boolean);
    profile.projects = (profile.projects ?? []).filter(Boolean);
    profile.research = (profile.research ?? []).filter(Boolean);
  }

  const uncertain = [...new Set(raw.uncertain.filter((f) => (UNCERTAIN_FIELDS as readonly string[]).includes(f)))];
  return { profile, uncertain, gaps, source };
}

/** Empty draft used when extraction fails completely; the student fills it in. */
export function emptyDraft(source: DraftData["source"], gaps: string[] = ["all"]): DraftData {
  return {
    profile: {
      fullName: "",
      headline: null,
      school: null,
      grade: null,
      location: null,
      bio: null,
      skills: [],
      subjects: [],
      links: [],
      projects: [],
      research: [],
      hiddenFields: [],
    },
    uncertain: [],
    gaps,
    source,
  };
}

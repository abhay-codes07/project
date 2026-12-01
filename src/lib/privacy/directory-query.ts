import { z } from "zod";
import { publicProfileWhere } from "./public-profile";

/** Query params of /students, validated. Unknown or invalid values are dropped, not errors. */
const tokenSchema = z.string().trim().min(1).max(50);

export const PAGE_SIZE = 24;

export type DirectoryFilters = {
  q?: string;
  skill?: string;
  subject?: string;
  grade?: number;
  tag?: string;
  page: number;
};

function pick(v: unknown): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return typeof s === "string" ? s : undefined;
}

export function parseDirectoryParams(params: Record<string, unknown>): DirectoryFilters {
  const q = z.string().trim().min(1).max(100).safeParse(pick(params.q));
  const skill = tokenSchema.safeParse(pick(params.skill));
  const subject = tokenSchema.safeParse(pick(params.subject));
  const tag = tokenSchema.safeParse(pick(params.tag));
  const grade = z.coerce.number().int().min(6).max(12).safeParse(pick(params.grade));
  const page = z.coerce.number().int().min(1).max(500).safeParse(pick(params.page));
  return {
    q: q.success ? q.data : undefined,
    skill: skill.success ? skill.data : undefined,
    subject: subject.success ? subject.data : undefined,
    tag: tag.success ? tag.data : undefined,
    grade: grade.success ? grade.data : undefined,
    page: page.success ? page.data : 1,
  };
}

/**
 * Prisma `where` for the directory. Always starts from publicProfileWhere().
 * A grade filter never matches a student who hid their grade, otherwise the
 * filter itself would leak the hidden value.
 */
export function buildDirectoryWhere(f: DirectoryFilters, ids?: string[]) {
  const and: Record<string, unknown>[] = [publicProfileWhere()];
  if (f.skill) and.push({ skills: { has: f.skill } });
  if (f.subject) and.push({ subjects: { has: f.subject } });
  if (f.tag) and.push({ projects: { some: { tags: { has: f.tag } } } });
  if (f.grade !== undefined) {
    and.push({ grade: f.grade });
    and.push({ NOT: { hiddenFields: { has: "grade" } } });
  }
  if (ids) and.push({ id: { in: ids } });
  return { AND: and };
}

/** Build a /students URL that keeps filters in the query string (shareable, crawlable). */
export function directoryHref(f: Partial<DirectoryFilters>): string {
  const sp = new URLSearchParams();
  if (f.q) sp.set("q", f.q);
  if (f.skill) sp.set("skill", f.skill);
  if (f.subject) sp.set("subject", f.subject);
  if (f.grade !== undefined) sp.set("grade", String(f.grade));
  if (f.tag) sp.set("tag", f.tag);
  if (f.page && f.page > 1) sp.set("page", String(f.page));
  const s = sp.toString();
  return s ? `/students?${s}` : "/students";
}

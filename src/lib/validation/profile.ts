import { z } from "zod";
import { httpsUrl, multilineText, optionalHttpsUrl, optionalText, text } from "./sanitize";
import { isHideableKey } from "@/lib/privacy/public-profile";
import { normaliseSkills } from "@/lib/ai/skills";

/**
 * The ONLY fields a student may write. `.strict()` everywhere: unknown keys
 * such as role, isBuildemicsResearcher, programmeName, status or userId cause
 * a rejection, never a silent write (no mass assignment).
 */

export const linkInput = z
  .object({ label: text(60).pipe(z.string().min(1, "Label required")), url: httpsUrl })
  .strict();

export const projectInput = z
  .object({
    title: text(120).pipe(z.string().min(1, "Project title required")),
    description: multilineText(500),
    url: optionalHttpsUrl,
    tags: z
      .array(text(30))
      .max(8)
      .default([])
      .transform((t) => [...new Set(t.filter(Boolean))]),
  })
  .strict();

export const researchInput = z
  .object({
    title: text(160).pipe(z.string().min(1, "Research title required")),
    summary: multilineText(500),
    mentor: optionalText(100),
    year: z
      .number()
      .int()
      .min(2000)
      .max(2100)
      .nullish()
      .transform((v) => v ?? null),
    url: optionalHttpsUrl,
  })
  .strict();

export const editableProfileSchema = z
  .object({
    fullName: text(80).pipe(z.string().min(2, "Name is required")),
    headline: optionalText(90),
    school: optionalText(120),
    grade: z
      .number()
      .int()
      .min(6)
      .max(12)
      .nullish()
      .transform((v) => v ?? null),
    location: optionalText(80),
    bio: z
      .string()
      .nullish()
      .transform((v) => (v ? multilineText(600).parse(v) : null))
      .transform((v) => (v ? v : null)),
    skills: z
      .array(text(40))
      .max(20)
      .default([])
      .transform((s) => normaliseSkills(s).slice(0, 12)),
    subjects: z
      .array(text(40))
      .max(10)
      .default([])
      .transform((s) => [...new Set(s.filter(Boolean))]),
    links: z.array(linkInput).max(8).default([]),
    projects: z.array(projectInput).max(10).default([]),
    research: z.array(researchInput).max(10).default([]),
    hiddenFields: z
      .array(z.string().max(20))
      .max(20)
      .default([])
      .refine((arr) => arr.every(isHideableKey), { message: "Unknown privacy field" })
      .transform((a) => [...new Set(a)]),
  })
  .strict();

export type EditableProfile = z.output<typeof editableProfileSchema>;
export type EditableProfileInput = z.input<typeof editableProfileSchema>;

/** Consent toggle input. */
export const consentSchema = z.object({ consent: z.boolean() }).strict();

/** Admin-only update. Only reachable from the admin Server Action. */
export const adminResearcherSchema = z
  .object({
    profileId: z.string().min(1).max(40),
    isBuildemicsResearcher: z.boolean(),
    programmeName: optionalText(80),
  })
  .strict();

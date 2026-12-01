import { z } from "zod";

/** Trim, strip control characters, collapse whitespace, cap length. Plain text only. */
export function cleanText(input: string, max: number, { multiline = false } = {}): string {
  let s = input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  s = multiline
    ? s
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
    : s.replace(/\s+/g, " ").trim();
  return s.slice(0, max);
}

export const text = (max: number) => z.string().transform((v) => cleanText(v, max));
export const multilineText = (max: number) => z.string().transform((v) => cleanText(v, max, { multiline: true }));

/** Empty string or null → null; otherwise cleaned text. */
export const optionalText = (max: number) =>
  z
    .string()
    .nullish()
    .transform((v) => {
      const c = v ? cleanText(v, max) : "";
      return c.length ? c : null;
    });

export function isHttpsUrl(v: string): boolean {
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !!u.hostname && u.hostname.includes(".");
  } catch {
    return false;
  }
}

/** https: only. javascript:, data:, http: and anything unparsable are rejected. */
export const httpsUrl = z.string().trim().max(500).refine(isHttpsUrl, { message: "Links must start with https://" });

export const optionalHttpsUrl = z
  .string()
  .trim()
  .max(500)
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || isHttpsUrl(v), { message: "Links must start with https://" });

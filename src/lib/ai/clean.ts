/**
 * Text cleaning before anything leaves our server. Data minimisation for
 * minors: phone numbers, email addresses and street addresses are removed
 * before the text is sent to the LLM.
 */

/** ~12k tokens at ~4 chars/token. */
export const MAX_CHARS = 48_000;

export function normaliseWhitespace(s: string): string {
  return s
    .replace(/\r\n?/g, "\n")
    .replace(/[\t\f\v ]+/g, " ")
    .replace(/ {2,}/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** "environ-\nmental" -> "environmental" */
export function fixHyphenation(s: string): string {
  return s.replace(/([A-Za-z])-\n([a-z])/g, "$1$2");
}

/** Phone-like runs with 10–15 digits. Years and date ranges have fewer digits and survive. */
export function stripPhones(s: string): string {
  return s.replace(/\+?\(?\d[\d\s().-]{8,}\d/g, (m) => {
    const digits = m.replace(/\D/g, "").length;
    return digits >= 10 && digits <= 15 ? "[phone removed]" : m;
  });
}

export function stripEmails(s: string): string {
  return s.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email removed]");
}

const ADDRESS_WORDS =
  /\b(street|st\.|road|rd\.?|avenue|ave\.?|lane|ln\.?|nagar|colony|sector|block|apartments?|apt\.?|flat|floor|marg|house no\.?|h\.? ?no\.?|pin ?code|pincode|zip)\b/i;

/** Drops lines that look like a street address (a number plus an address word). */
export function stripAddresses(s: string): string {
  return s
    .split("\n")
    .map((line) => (/\d/.test(line) && ADDRESS_WORDS.test(line) && line.length < 160 ? "[address removed]" : line))
    .join("\n");
}

export function cleanResumeText(raw: string): string {
  let s = normaliseWhitespace(raw);
  s = fixHyphenation(s);
  s = stripEmails(s);
  s = stripPhones(s);
  s = stripAddresses(s);
  return s.slice(0, MAX_CHARS);
}

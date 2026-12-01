/**
 * Default avatar: an initials SVG generated locally (no photo, no third-party
 * request). Colours come from the brand palette, picked by a hash of the slug.
 */
const PAIRS: [string, string][] = [
  ["#F4F2FF", "#5C1FD0"],
  ["#BA8CEE", "#252829"],
  ["#2F1AA3", "#F4F2FF"],
  ["#5C1FD0", "#FFFFFF"],
];

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const chars = (parts.length > 1 ? [parts[0][0], parts[parts.length - 1][0]] : [parts[0]?.[0] ?? "?"]).join("");
  return chars.toUpperCase().replace(/[^A-Z0-9]/g, "") || "?";
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export function avatarColors(seed: string): { bg: string; fg: string } {
  const [bg, fg] = PAIRS[hash(seed) % PAIRS.length];
  return { bg, fg };
}

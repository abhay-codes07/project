import { describe, expect, it } from "vitest";
import { adminResearcherSchema, consentSchema, editableProfileSchema } from "@/lib/validation/profile";
import { cleanText, isHttpsUrl } from "@/lib/validation/sanitize";

const valid = {
  fullName: "  Aarav   Fictus ",
  headline: "Studies heat",
  school: null,
  grade: 11,
  location: null,
  bio: null,
  skills: ["js", "JavaScript", "python3"],
  subjects: ["Climate"],
  links: [{ label: "GitHub", url: "https://github.com/a" }],
  projects: [{ title: "P", description: "d", url: null, tags: ["x"] }],
  research: [],
  hiddenFields: ["school", "link:0"],
};

describe("editable profile schema (mass assignment)", () => {
  it("accepts student-editable fields and normalises them", () => {
    const r = editableProfileSchema.parse(valid);
    expect(r.fullName).toBe("Aarav Fictus");
    expect(r.skills).toEqual(["JavaScript", "Python"]);
  });

  for (const key of [
    "isBuildemicsResearcher",
    "role",
    "programmeName",
    "status",
    "userId",
    "directoryConsent",
    "slug",
  ]) {
    it(`rejects unknown key "${key}"`, () => {
      const value =
        key === "isBuildemicsResearcher" || key === "directoryConsent" ? true : key === "role" ? "ADMIN" : "x";
      const r = editableProfileSchema.safeParse({ ...valid, [key]: value });
      expect(r.success).toBe(false);
      expect(r.error?.issues[0].code).toBe("unrecognized_keys");
    });
  }

  it("rejects unknown keys nested in projects", () => {
    const r = editableProfileSchema.safeParse({ ...valid, projects: [{ ...valid.projects[0], profileId: "other" }] });
    expect(r.success).toBe(false);
  });

  it("rejects javascript:, data: and http: URLs", () => {
    for (const url of [
      "javascript:alert(1)",
      "data:text/html,<script>",
      "http://insecure.com",
      "https://",
      "notaurl",
    ]) {
      expect(editableProfileSchema.safeParse({ ...valid, links: [{ label: "x", url }] }).success).toBe(false);
    }
  });

  it("rejects grades outside 6-12 and unknown privacy keys", () => {
    expect(editableProfileSchema.safeParse({ ...valid, grade: 13 }).success).toBe(false);
    expect(editableProfileSchema.safeParse({ ...valid, hiddenFields: ["email"] }).success).toBe(false);
  });

  it("consent and admin schemas are strict", () => {
    expect(consentSchema.safeParse({ consent: true, userId: "someone-else" }).success).toBe(false);
    expect(
      adminResearcherSchema.safeParse({ profileId: "p", isBuildemicsResearcher: true, role: "ADMIN" }).success,
    ).toBe(false);
  });
});

describe("sanitising", () => {
  it("strips control characters, collapses whitespace and caps length", () => {
    expect(cleanText("a\u0000b\u0007  \n c", 100)).toBe("ab c");
    expect(cleanText("x".repeat(50), 10)).toHaveLength(10);
  });
  it("https only", () => {
    expect(isHttpsUrl("https://example.com/a")).toBe(true);
    expect(isHttpsUrl("HTTPS://EXAMPLE.COM")).toBe(true);
    expect(isHttpsUrl("http://example.com")).toBe(false);
    expect(isHttpsUrl("https://localhost")).toBe(false);
  });
});

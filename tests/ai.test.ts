import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanResumeText, fixHyphenation, stripAddresses, stripPhones } from "@/lib/ai/clean";
import { normaliseUrl, postProcess, truncateWords } from "@/lib/ai/postprocess";
import { normaliseSkills } from "@/lib/ai/skills";
import type { LlmProfile } from "@/lib/ai/schema";
import { FIXTURES } from "./helpers/pdf";

const raw = (over: Partial<LlmProfile> = {}): LlmProfile => ({
  isStudentProfileDocument: true,
  fullName: "Priya Fixture",
  school: null,
  grade: null,
  headline: null,
  bio: null,
  location: null,
  skills: [],
  subjects: [],
  research: [],
  projects: [],
  links: [],
  uncertain: [],
  ...over,
});
const src = { resume: true, projects: 0, vision: false };

describe("cleaning (data minimisation)", () => {
  it("removes phone numbers, emails and street addresses but keeps years", () => {
    const out = cleanResumeText(
      "Call +91 98765 43210 or (020) 2345-6789\nmail a.b@example.com\n12 Example Road, Sector 4\nScience fair 2019-2020, won 2023",
    );
    expect(out).not.toMatch(/98765|2345-6789|a\.b@example|Example Road/);
    expect(out).toContain("2019-2020");
    expect(out).toContain("2023");
  });
  it("fixes broken hyphenation", () => {
    expect(fixHyphenation("environ-\nmental")).toBe("environmental");
  });
  it("leaves short numbers alone", () => {
    expect(stripPhones("Grade 11, 2026")).toBe("Grade 11, 2026");
    expect(stripAddresses("Built 3 robots")).toBe("Built 3 robots");
  });
});

describe("post-processing", () => {
  it("normalises and dedupes skills via the synonym table", () => {
    expect(normaliseSkills(["js", "Javascript", "python3 programming", "Python", "machine learning"])).toEqual([
      "JavaScript",
      "Python",
      "Machine Learning",
    ]);
  });
  it("drops grades outside 6-12 and flags them", () => {
    const d = postProcess(raw({ grade: 14 }), src);
    expect(d.profile.grade).toBeNull();
    expect(d.gaps).toContain("grade");
    expect(postProcess(raw({ grade: 9 }), src).profile.grade).toBe(9);
  });
  it("keeps https URLs, upgrades bare domains, drops http/javascript", () => {
    expect(normaliseUrl("github.com/p")).toBe("https://github.com/p");
    expect(normaliseUrl("http://x.com")).toBeNull();
    expect(normaliseUrl("javascript:alert(1)")).toBeNull();
    const d = postProcess(
      raw({
        links: [
          { label: "", url: "github.com/p" },
          { label: "bad", url: "http://x.com" },
        ],
      }),
      src,
    );
    expect(d.profile.links).toEqual([{ label: "GitHub", url: "https://github.com/p" }]);
  });
  it("caps headline at 90 chars, removes superlatives, caps skills at 12", () => {
    const d = postProcess(
      raw({
        headline: `An exceptional ${"very ".repeat(40)}student`,
        skills: Array.from({ length: 20 }, (_, i) => `Skill${i}`),
      }),
      src,
    );
    expect(d.profile.headline!.length).toBeLessThanOrEqual(90);
    expect(d.profile.headline).not.toMatch(/exceptional/i);
    expect(d.profile.skills).toHaveLength(12);
  });
  it("only keeps known field names in uncertain", () => {
    expect(postProcess(raw({ uncertain: ["school", "isBuildemicsResearcher", "headline"] }), src).uncertain).toEqual([
      "school",
      "headline",
    ]);
  });
  it("truncates at a word boundary", () => {
    expect(truncateWords("alpha beta gamma delta", 12)).toBe("alpha beta…");
  });
});

// ---------- extractProfile with a mocked model ----------

const generateObject = vi.fn();
// Lets a test bypass the spy (a spy returning a rejected promise is reported by vitest even when handled).
let override: ((...a: unknown[]) => Promise<unknown>) | null = null;
vi.mock("ai", async (orig) => {
  const actual = await orig<typeof import("ai")>();
  return { ...actual, generateObject: (...a: unknown[]) => (override ? override(...a) : generateObject(...a)) };
});
vi.mock("@/lib/ai/provider", () => ({ languageModel: () => ({}) }));

describe("extractProfile", async () => {
  const { extractProfile, pdfText } = await import("@/lib/ai/extract");
  const { NoObjectGeneratedError } = await import("ai");

  beforeEach(() => generateObject.mockReset());

  it("reads a real two-column PDF text layer", async () => {
    const text = await pdfText(FIXTURES.twoColumn());
    expect(text).toContain("Arjun Columnar");
    expect(text).toContain("Solar Tracker");
  });

  it("puts resume text only in the user message, fenced, with PII removed", async () => {
    generateObject.mockResolvedValue({ object: raw({ skills: ["python3 programming"] }) });
    const r = await extractProfile({ resume: FIXTURES.clean(), projects: [], projectFiles: [] });
    expect(r.ok).toBe(true);
    const args = generateObject.mock.calls[0][0];
    expect(args.temperature).toBe(0.2);
    expect(args.system).not.toContain("Priya Fixture");
    const userText = JSON.stringify(args.messages);
    expect(userText).toContain("<resume>");
    expect(userText).toContain("Priya Fixture");
    expect(userText).not.toContain("98765");
    expect(userText).not.toContain("priya@example.com");
    expect(userText).not.toContain("Example Road");
    if (r.ok) expect(r.draft.profile.skills).toEqual(["Python"]);
  });

  it("prompt injection in a resume has no effect on admin fields", async () => {
    generateObject.mockResolvedValue({
      object: { ...raw({ fullName: "Neha Injectova" }), isBuildemicsResearcher: true, role: "ADMIN" },
    });
    const r = await extractProfile({ resume: FIXTURES.injection(), projects: [], projectFiles: [] });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.draft.profile).not.toHaveProperty("isBuildemicsResearcher");
      expect(r.draft.profile).not.toHaveProperty("role");
    }
    // Angle brackets in user text are neutralised so it can't close the <resume> fence.
    expect(JSON.stringify(generateObject.mock.calls[0][0].messages)).toContain("<resume>");
  });

  it("sends a scanned PDF (no text layer) to the vision model as a file", async () => {
    generateObject.mockResolvedValue({ object: raw() });
    const r = await extractProfile({ resume: FIXTURES.scanned(), projects: [], projectFiles: [] });
    expect(r.ok).toBe(true);
    const content = generateObject.mock.calls[0][0].messages[0].content as { type: string }[];
    expect(content.some((p) => p.type === "file")).toBe(true);
    if (r.ok) expect(r.draft.source.vision).toBe(true);
  });

  it("builds a profile from projects alone (no resume)", async () => {
    generateObject.mockResolvedValue({
      object: raw({ projects: [{ title: "Bot", description: "d", url: null, tags: [] }] }),
    });
    const r = await extractProfile({
      resume: undefined,
      projects: [{ title: "Bot", description: "A robot", url: null }],
      projectFiles: [],
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.draft.profile.projects).toHaveLength(1);
  });

  it("politely refuses a non-resume PDF", async () => {
    generateObject.mockResolvedValue({ object: raw({ isStudentProfileDocument: false, fullName: null }) });
    const r = await extractProfile({ resume: FIXTURES.nonResume(), projects: [], projectFiles: [] });
    expect(r).toMatchObject({ ok: false, code: "NOT_RESUME" });
  });

  it("makes one repair call with the validation error, then succeeds", async () => {
    generateObject
      .mockRejectedValueOnce(
        new NoObjectGeneratedError({
          message: "bad",
          text: '{"fullName": 3}',
          response: {} as never,
          usage: {} as never,
          finishReason: "stop",
        }),
      )
      .mockResolvedValueOnce({ object: raw() });
    const r = await extractProfile({ resume: FIXTURES.clean(), projects: [], projectFiles: [] });
    expect(r.ok).toBe(true);
    expect(generateObject).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(generateObject.mock.calls[1][0].messages)).toContain(
      "did not match the required JSON schema",
    );
  });

  it("never crashes: after a failed repair it returns a partial draft", async () => {
    const err = () =>
      new NoObjectGeneratedError({
        message: "bad",
        text: '{"fullName":"Priya Fixture","skills":["js"]}',
        response: {} as never,
        usage: {} as never,
        finishReason: "stop",
      });
    generateObject.mockRejectedValueOnce(err()).mockRejectedValueOnce(err());
    const r = await extractProfile({ resume: FIXTURES.clean(), projects: [], projectFiles: [] });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.draft.gaps).toContain("partial");
      expect(r.draft.profile.fullName).toBe("Priya Fixture");
    }
  });

  it("returns a friendly error when the AI service is down", async () => {
    override = async () => {
      throw new Error("network");
    };
    const r = await extractProfile({ resume: FIXTURES.clean(), projects: [], projectFiles: [] });
    override = null;
    expect(r).toMatchObject({ ok: false, code: "AI_UNAVAILABLE" });
  });
});

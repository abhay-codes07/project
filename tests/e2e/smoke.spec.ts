import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";

/**
 * Full flow: sign in (test account) -> consent on -> upload resume (or fill in
 * by hand when E2E_SKIP_AI=1) -> review -> publish -> a logged-out visitor
 * finds the card via search -> opens the profile -> consent off -> 404.
 */

const EMAIL = process.env.E2E_EMAIL ?? "e2e-student@example.com";
const NAME = `Testkid E2E ${Date.now().toString(36)}`;

function newSessionToken(): string {
  const tsx = "node_modules/tsx/dist/cli.mjs";
  return execFileSync(process.execPath, [tsx, "scripts/create-test-session.ts", EMAIL], { encoding: "utf8" }).trim();
}

test("consent-first publish flow", async ({ page, browser, baseURL }) => {
  const token = newSessionToken();
  const url = new URL(baseURL!);
  await page.context().addCookies([
    {
      name: url.protocol === "https:" ? "__Secure-authjs.session-token" : "authjs.session-token",
      value: token,
      domain: url.hostname,
      path: "/",
      httpOnly: true,
      secure: url.protocol === "https:",
      sameSite: "Lax",
    },
  ]);

  // 1. Dashboard: consent is OFF by default, with the exact wording.
  await page.goto("/dashboard");
  const consent = page.getByRole("switch", { name: "Show my profile in the Buildemics public directory" });
  await expect(consent).toHaveAttribute("aria-checked", "false");
  await consent.click();
  await expect(consent).toHaveAttribute("aria-checked", "true");
  await page.reload();
  await expect(consent).toHaveAttribute("aria-checked", "true"); // persisted

  // 2. Upload (AI) or start a blank draft.
  if (process.env.E2E_SKIP_AI === "1") {
    await page.getByRole("button", { name: "Fill it in myself" }).click();
  } else {
    await page.locator("#resume").setInputFiles("tests/fixtures/resume.pdf");
    await page.getByRole("button", { name: /Draft my profile with AI/ }).click();
  }
  await page.waitForURL("**/dashboard/review", { timeout: 60_000 });

  // 3. Review & edit, then publish.
  await page.getByLabel("Full name").fill(NAME);
  await page.getByLabel(/^Headline/).fill("Builds tiny weather stations for school rooftops");
  await page.locator("#skill-add").fill("Python");
  await page.locator("#skill-add").press("Enter");
  await page.getByRole("button", { name: /^Publish/ }).click();
  await page.waitForURL("**/dashboard?published=*");
  await expect(page.getByText("Published", { exact: true })).toBeVisible();
  const slug = new URL(page.url()).searchParams.get("published")!;

  // 4. A logged-out visitor finds the card via search and opens the profile.
  const visitor = await browser.newContext();
  const v = await visitor.newPage();
  await v.goto(`/students?q=${encodeURIComponent("weather stations")}`);
  await v
    .getByRole("link", { name: new RegExp(NAME) })
    .first()
    .click();
  await expect(v).toHaveURL(new RegExp(`/students/${slug}$`));
  await expect(v.getByRole("heading", { level: 1 })).toHaveText(NAME);
  await expect(v.locator('script[type="application/ld+json"]')).toHaveCount(1);

  // 5. Consent off -> profile 404s and is gone from sitemap and llms.txt.
  await page.goto("/dashboard");
  await page.getByRole("switch", { name: "Show my profile in the Buildemics public directory" }).click();
  await expect(page.getByText("Hidden", { exact: true })).toBeVisible();

  const res = await v.goto(`/students/${slug}`);
  expect(res?.status()).toBe(404);
  expect(await (await v.request.get("/sitemap.xml")).text()).not.toContain(slug);
  expect(await (await v.request.get("/llms.txt")).text()).not.toContain(slug);
  const md = await v.request.get(`/students/${slug}.md`);
  expect(md.status()).toBe(404);
  await v.goto(`/students?q=${encodeURIComponent("weather stations")}`);
  await expect(v.getByRole("link", { name: new RegExp(NAME) })).toHaveCount(0);
  await visitor.close();
});

test("no horizontal scroll at 360px @mobile", async ({ page }) => {
  for (const path of ["/", "/students", "/students/aarav-fictus", "/login"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0);
  }
});

test("admin area is a 404 for visitors", async ({ page }) => {
  const res = await page.goto("/admin");
  expect(res?.status()).toBe(404);
});

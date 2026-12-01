import { defineConfig, devices } from "@playwright/test";

/**
 * Smoke test. Target a preview/production URL with PLAYWRIGHT_BASE_URL
 * (defaults to a locally running `npm start`).
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  retries: 0,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-360", use: { ...devices["Pixel 5"], viewport: { width: 360, height: 780 } }, grep: /@mobile/ },
  ],
});

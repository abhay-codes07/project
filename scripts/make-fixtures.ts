/**
 * Writes the messy-resume test set to tests/fixtures/*.pdf (also used for
 * manual testing on the live URL and by the Playwright smoke test).
 * Usage: npx tsx scripts/make-fixtures.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FIXTURES } from "../tests/helpers/pdf";

const dir = join(process.cwd(), "tests", "fixtures");
mkdirSync(dir, { recursive: true });
const files: Record<string, Uint8Array> = {
  "resume.pdf": FIXTURES.clean(),
  "two-column.pdf": FIXTURES.twoColumn(),
  "scanned.pdf": FIXTURES.scanned(),
  "not-a-resume.pdf": FIXTURES.nonResume(),
  "injection.pdf": FIXTURES.injection(),
  // An executable renamed to .pdf: must be rejected by the magic-byte check.
  "fake-resume.pdf": new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04]),
};
for (const [name, bytes] of Object.entries(files)) writeFileSync(join(dir, name), bytes);
console.log(`Wrote ${Object.keys(files).length} fixtures to tests/fixtures`);

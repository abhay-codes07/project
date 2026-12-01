/**
 * Creates (or reuses) a dedicated E2E test user and a fresh database session,
 * and prints the session token. Used by the Playwright smoke test so it can
 * sign in without driving Google/email UIs. Run against the same DATABASE_URL
 * as the deployment under test.
 *
 * Usage: npx tsx scripts/create-test-session.ts e2e-student@example.com
 * The user is a normal STUDENT. Delete it afterwards with --delete.
 */
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const email = (process.argv[2] ?? "e2e-student@example.com").toLowerCase();

async function main() {
  if (process.argv.includes("--delete")) {
    await prisma.user.deleteMany({ where: { email } });
    console.log(`deleted ${email}`);
    return;
  }
  // Start clean so the test always begins with consent OFF and no draft.
  await prisma.user.deleteMany({ where: { email } });
  const user = await prisma.user.create({ data: { email, name: "E2E Testkid", emailVerified: new Date() } });
  const sessionToken = randomBytes(32).toString("hex");
  await prisma.session.create({
    data: { sessionToken, userId: user.id, expires: new Date(Date.now() + 60 * 60 * 1000) },
  });
  process.stdout.write(sessionToken);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

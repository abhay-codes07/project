/**
 * One-off: promote an existing user to ADMIN. Never exposed over HTTP.
 * Usage: npm run make-admin -- someone@example.org
 * (The user must have signed in once so their row exists.)
 */
import { PrismaClient } from "@prisma/client";
import { z } from "zod";

const email = z.email().safeParse(process.argv[2]?.trim().toLowerCase());
if (!email.success) {
  console.error("Usage: npm run make-admin -- <email>");
  process.exit(1);
}

const prisma = new PrismaClient();
prisma.user
  .update({ where: { email: email.data }, data: { role: "ADMIN" }, select: { email: true, role: true } })
  .then((u) => console.log(`${u.email} is now ${u.role}`))
  .catch(() => {
    console.error("No user with that email. Ask them to sign in once first.");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

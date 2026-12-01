import "server-only";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "./client";

/** Auth.js adapter, kept inside src/lib/db so only this layer touches Prisma. */
export const authAdapter = PrismaAdapter(prisma);

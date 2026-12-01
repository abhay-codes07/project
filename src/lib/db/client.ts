import "server-only";
import { PrismaClient } from "@prisma/client";
import { env } from "@/env";

// Single PrismaClient per server instance (survives hot reload in dev).
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: env.NODE_ENV === "production" ? ["error"] : ["warn", "error"],
  });

if (env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

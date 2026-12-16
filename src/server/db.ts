import type { PrismaClient } from "@/generated/prisma/client";

import { createPrismaClient } from "./prisma-client";

/**
 * The one PrismaClient — and so the one connection pool — per server process.
 *
 * Kept on `globalThis` in every environment, not just development. In dev it
 * survives HMR, which would otherwise open a new pool per reload. In
 * production it matters as much: Next.js bundles this module into several
 * server chunks (the proxy, pages, route handlers), and each chunk evaluating
 * it separately would open its own pool inside the same process.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const db = (globalForPrisma.prisma ??= createPrismaClient());

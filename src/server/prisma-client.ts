import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";

/**
 * Connections each server instance may hold. On Vercel every function instance
 * gets its own pool, so a handful of warm instances at the pg default of 10
 * each was enough to exhaust the database's connection limit. Three covers a
 * portfolio's parallel queries per request.
 */
const POOL_MAX_CONNECTIONS = 3;

/** Hand idle connections back quickly — an idle instance should hold none. */
const POOL_IDLE_TIMEOUT_MS = 10_000;

/** Fail a query that cannot get a connection, rather than hang the request. */
const POOL_CONNECTION_TIMEOUT_MS = 10_000;

/**
 * Where the app connects at runtime. Prisma Postgres hands out two URLs:
 * `DATABASE_URL_POOLED` goes through its connection pooler and is meant for
 * the app, while `DATABASE_URL` is a direct connection reserved for
 * migrations — `prisma7.config.ts` keeps using that one. Elsewhere (local
 * Postgres, Docker) only `DATABASE_URL` exists, and it serves both.
 */
function runtimeConnectionString(): string | undefined {
  return process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL;
}

/**
 * Prisma 7 connects through a driver adapter rather than a bundled engine.
 * Built here once so the app and the scripts share identical configuration;
 * app code imports the singleton `db` from `./db` instead of calling this.
 */
export function createPrismaClient(): PrismaClient {
  const connectionString =
    runtimeConnectionString() ||
    // `next build` imports every route to collect its configuration, and the
    // Docker build has no database. Constructing the client never connects —
    // the pool only dials on the first query — so an unreachable placeholder
    // is safe here. Nothing may query during the build (see `force-dynamic`
    // on the public layout).
    (process.env.NEXT_PHASE === "phase-production-build"
      ? "postgresql://build:build@127.0.0.1:1/build"
      : undefined);

  if (!connectionString) {
    throw new Error("DATABASE_URL_POOLED or DATABASE_URL must be set.");
  }

  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      max: POOL_MAX_CONNECTIONS,
      idleTimeoutMillis: POOL_IDLE_TIMEOUT_MS,
      connectionTimeoutMillis: POOL_CONNECTION_TIMEOUT_MS,
    }),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

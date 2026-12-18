import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const TRANSIENT_PRISMA_CODES = new Set([
  "P1001", // Can't reach database server
  "P1002", // Database server timed out
  "P1008", // Operations timed out
  "P1017", // Server has closed the connection
  "P2024", // Connection pool timed out
]);

const TRANSIENT_PG_CODES = new Set([
  "42P05", // prepared statement already exists
  "26000", // prepared statement does not exist
  "57P01", // admin_shutdown
  "57P03", // cannot_connect_now
  "08001", // unable to establish connection
  "08003", // connection does not exist
  "08006", // connection failure
]);

const TRANSIENT_MESSAGE_FRAGMENTS = [
  "can't reach database server",
  "server has closed the connection",
  "connection terminated",
  "connection reset",
  "econnreset",
  "econnrefused",
  "etimedout",
  "timed out",
  "socket hang up",
  "prepared statement",
];

/**
 * Ensures pooled PostgreSQL URLs (e.g. Neon `-pooler`) include `pgbouncer=true`
 * and an adequate `connect_timeout` so serverless cold-starts do not hit
 * prepared-statement collisions or premature handshake timeouts.
 */
export function normalizeDatabaseUrl(rawUrl: string | undefined): string | undefined {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return undefined;

  try {
    const parsed = new URL(trimmed);
    const isPostgres =
      parsed.protocol === "postgresql:" || parsed.protocol === "postgres:";
    if (!isPostgres) return trimmed;

    const isPooler =
      parsed.hostname.includes("-pooler") || parsed.hostname.includes("pooler.");
    if (!isPooler) return trimmed;

    let changed = false;
    if (!parsed.searchParams.has("pgbouncer")) {
      parsed.searchParams.set("pgbouncer", "true");
      changed = true;
    }
    if (!parsed.searchParams.has("connect_timeout")) {
      parsed.searchParams.set("connect_timeout", "15");
      changed = true;
    }

    return changed ? parsed.toString() : trimmed;
  } catch {
    return trimmed;
  }
}

export function isTransientDbError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as {
    name?: string;
    code?: string;
    message?: string;
    meta?: { code?: string };
  };

  if (err.name === "PrismaClientInitializationError") return true;
  if (err.code && TRANSIENT_PRISMA_CODES.has(err.code)) return true;
  if (err.meta?.code && TRANSIENT_PG_CODES.has(err.meta.code)) return true;

  const msg = (err.message || "").toLowerCase();
  return TRANSIENT_MESSAGE_FRAGMENTS.some((fragment) => msg.includes(fragment));
}

export async function withDbRetry<T>(
  operation: () => Promise<T>,
  options: { retries?: number; baseDelayMs?: number } = {}
): Promise<T> {
  const retries = options.retries ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 250;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt >= retries || !isTransientDbError(error)) {
        throw error;
      }
      await new Promise((resolve) =>
        setTimeout(resolve, baseDelayMs * (attempt + 1))
      );
    }
  }

  throw lastError;
}

const resolvedUrl = normalizeDatabaseUrl(
  process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL
);

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(resolvedUrl ? { datasourceUrl: resolvedUrl } : {}),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

globalForPrisma.prisma = prisma;

import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { env } from "@/server/config/env";

/**
 * The only place a database client is created. A second client would open its own
 * connection pool and use up the connection limit.
 */
function createClient() {
  const adapter = new PrismaPg({
    connectionString: env.database().DATABASE_URL,
    max: 10,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    // Gives up on a stuck query and closes its connection, so a few of them can't hold the
    // whole pool. Checked here, because poolers refuse connections that ask for statement_timeout.
    query_timeout: 15_000,
  });
  return new PrismaClient({ adapter });
}

// Next.js reloads modules during development; the global keeps one pool across reloads.
const globalForDb = globalThis as unknown as { db?: PrismaClient };

export function getDb(): PrismaClient {
  return (globalForDb.db ??= createClient());
}

import "server-only";
import type { WorkspaceContext } from "@/server/auth/session";
import { getDb } from "@/server/db/client";

/**
 * Stops scripts, not people: a person working fast stays far below these numbers.
 * Credits limit the cost of images; this limits the load on the database and other services.
 */
const LIMITS = {
  image: 20,
  upload: 40,
  confirm: 40,
  project: 20,
  /** Renaming, archiving and removing. */
  change: 60,
  headline: 90,
  message: 60,
  people: 20,
  /** Asking Clerk for the subscription. */
  plan: 10,
}; // Per person and minute.

export type LimitedAction = keyof typeof LIMITS;

export const TOO_FAST = "That’s a lot of requests at once. Wait a minute and try again.";

/** Counts this request. One statement, so parallel requests cannot slip past the limit. */
export async function isWithinLimit(ctx: WorkspaceContext, action: LimitedAction): Promise<boolean> {
  const [{ count }] = await getDb().$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" AS r ("key", "windowStart", "count")
    VALUES (${`${action}:${ctx.userId}`}, now(), 1)
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN r."windowStart" < now() - interval '1 minute' THEN 1 ELSE r."count" + 1 END,
      "windowStart" = CASE WHEN r."windowStart" < now() - interval '1 minute' THEN now() ELSE r."windowStart" END
    RETURNING "count"`;
  return count <= LIMITS[action];
}

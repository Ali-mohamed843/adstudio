import { afterAll, expect, it } from "vitest";
import { getDb } from "@/server/db/client";

const db = getDb();
afterAll(() => db.$disconnect());

it("lets go of stuck queries, so they can't hold every connection of a server", async () => {
  // Ten is the whole pool. pg_sleep stands in for queries that wait on something for a long time.
  const stuck = Array.from({ length: 10 }, () => db.$queryRaw`SELECT 1 AS "done" FROM pg_sleep(40)`);
  const results = await Promise.allSettled(stuck);
  expect(results.map(({ status }) => status)).toEqual(Array(10).fill("rejected"));

  const start = Date.now();
  await db.workspace.count();
  expect(Date.now() - start).toBeLessThan(2_000);
}, 60_000);

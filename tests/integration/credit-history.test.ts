import { randomUUID } from "node:crypto";
import { afterAll, expect, it } from "vitest";
import { getCreditBalance, startPeriod } from "@/server/credits/credits";
import { HISTORY_PAGE, listCreditHistory } from "@/server/credits/history";
import { getDb } from "@/server/db/client";
import { ensureWorkspace } from "@/server/workspaces/workspaces";

const db = getDb();
afterAll(() => db.$disconnect());

async function workspace() {
  const ctx = { workspaceId: `org_${randomUUID()}`, userId: `user_${randomUUID()}`, isAdmin: true };
  await ensureWorkspace(ctx.workspaceId);
  return ctx;
}

it("shows every entry once across pages, and none of another workspace", async () => {
  const [ctx, other] = [await workspace(), await workspace()];
  await getCreditBalance(other);
  for (let i = 0; i < 28; i++) {
    await db.$transaction((tx) => startPeriod(tx, { workspaceId: ctx.workspaceId, period: `test:${i}`, credits: 5 }));
  }
  const first = await listCreditHistory(ctx); // 28 grants and 27 expiries
  expect(first.lines).toHaveLength(HISTORY_PAGE);
  const second = await listCreditHistory(ctx, first.next!);
  expect(second).toMatchObject({ next: null });

  const ids = [...first.lines, ...second.lines].map((line) => line.id);
  expect(new Set(ids).size).toBe(55);
  const own = await db.creditEntry.findMany({ where: { workspaceId: ctx.workspaceId }, select: { id: true } });
  expect(ids.toSorted()).toEqual(own.map((entry) => entry.id).toSorted());
  expect((await listCreditHistory(ctx, (await listCreditHistory(other)).lines[0].id)).lines.length).toBeLessThanOrEqual(0);
});

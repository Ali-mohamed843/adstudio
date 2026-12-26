import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it } from "vitest";
import { PLANS } from "@/config/plans";
import type { WorkspaceContext } from "@/server/auth/session";
import { getCreditBalance, refundImage, reserveCredits, startPeriod } from "@/server/credits/credits";
import { getDb } from "@/server/db/client";
import { ensureWorkspace } from "@/server/workspaces/workspaces";

const FREE = PLANS.free.monthlyCredits;
const db = getDb();
const january = new Date("2027-01-15T12:00:00Z");
const february = new Date("2027-02-01T00:00:00Z");
let admin: WorkspaceContext;

async function newWorkspace(userId: string, isAdmin = true): Promise<WorkspaceContext> {
  const workspaceId = `org_${randomUUID()}`;
  await ensureWorkspace(workspaceId);
  return { workspaceId, userId, isAdmin };
}

const reserve = (amount: number, jobId = randomUUID()) =>
  db.$transaction((tx) => reserveCredits(tx, { ...admin, jobId, amount }));

const grant = (credits: number) =>
  db.$transaction((tx) => startPeriod(tx, { workspaceId: admin.workspaceId, period: randomUUID(), credits }));

async function balance(workspaceId = admin.workspaceId) {
  const { creditBalance } = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId } });
  const { _sum } = await db.creditEntry.aggregate({ where: { workspaceId }, _sum: { amount: true } });
  expect(_sum.amount ?? 0).toBe(creditBalance); // The ledger always explains the balance.
  return creditBalance;
}

beforeEach(async () => {
  admin = await newWorkspace(`user_${randomUUID()}`);
});
afterAll(() => db.$disconnect());

it("grants the monthly credits once when 10 pages load together", async () => {
  await Promise.all(Array.from({ length: 10 }, () => getCreditBalance(admin, january)));
  expect(await balance()).toBe(FREE);
});

it("replaces unused credits in a new month instead of adding to them", async () => {
  await getCreditBalance(admin, january);
  await reserve(3);
  expect(await getCreditBalance(admin, february)).toBe(FREE);
  expect(await balance()).toBe(FREE);
});

it("funds one workspace per person, even when two are opened together", async () => {
  const second = await newWorkspace(admin.userId);
  await Promise.all([getCreditBalance(admin, january), getCreditBalance(second, january)]);
  expect((await balance()) + (await balance(second.workspaceId))).toBe(FREE);
});

it("does not let a member use up their own free claim on someone else's workspace", async () => {
  const member = { ...admin, userId: `user_${randomUUID()}`, isAdmin: false };
  expect(await getCreditBalance(member, january)).toBe(0);
  expect(await getCreditBalance(admin, january)).toBe(FREE);
  expect(await getCreditBalance(member, january)).toBe(FREE);
});

it("lets exactly 5 of 10 parallel requests spend 5 credits", async () => {
  await grant(5);
  const results = await Promise.all(Array.from({ length: 10 }, () => reserve(1)));
  expect(results.filter(Boolean)).toHaveLength(5);
  expect(await balance()).toBe(0);
});

it("takes nothing when the balance is too low", async () => {
  await grant(3);
  expect(await reserve(4)).toBe(false);
  expect(await balance()).toBe(3);
});

it("charges a job once even if it is reserved twice", async () => {
  await grant(10);
  const jobId = randomUUID();
  const results = await Promise.allSettled([reserve(4, jobId), reserve(4, jobId)]);
  expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
  expect(await balance()).toBe(6);
});

it("refunds an image once however often it is reported", async () => {
  await grant(4);
  await reserve(4);
  const refund = { workspaceId: admin.workspaceId, imageId: randomUUID(), amount: 1 };
  await Promise.all(Array.from({ length: 5 }, () => db.$transaction((tx) => refundImage(tx, refund))));
  expect(await balance()).toBe(1);
});

it("has a database rule against a negative balance", async () => {
  await expect(
    db.workspace.update({ where: { id: admin.workspaceId }, data: { creditBalance: -1 } }),
  ).rejects.toThrow();
});

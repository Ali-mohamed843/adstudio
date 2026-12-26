import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeEach, expect, it, vi } from "vitest";
import { PLANS } from "@/config/plans";
import type { WorkspaceContext } from "@/server/auth/session";
import { getCreditBalance, refundImage, reserveCredits, startPeriod } from "@/server/credits/credits";
import { getDb } from "@/server/db/client";
import { ensureWorkspace } from "@/server/workspaces/workspaces";

const FREE = PLANS.free.credits;
const db = getDb();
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
afterEach(() => vi.useRealTimers());
afterAll(() => db.$disconnect());

it("grants the free credits once when 10 pages load together", async () => {
  await Promise.all(Array.from({ length: 10 }, () => getCreditBalance(admin)));
  expect(await balance()).toBe(FREE);
});

it("gives the free credits once, not again next month", async () => {
  await getCreditBalance(admin);
  await reserve(3);
  vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 40 * 86_400_000 });
  expect(await getCreditBalance(admin)).toBe(FREE - 3);
  await reserve(FREE - 3);
  expect(await getCreditBalance(admin)).toBe(0);
  expect(await balance()).toBe(0);
});

it("gives nothing more to a workspace that got its free credits when they were monthly", async () => {
  await db.$transaction((tx) =>
    startPeriod(tx, { workspaceId: admin.workspaceId, period: "free:2026-12", credits: 10 }),
  );
  await reserve(10);
  expect(await getCreditBalance(admin)).toBe(0);
});

it("funds one workspace per person, even when two are opened together", async () => {
  const second = await newWorkspace(admin.userId);
  await Promise.all([getCreditBalance(admin), getCreditBalance(second)]);
  expect((await balance()) + (await balance(second.workspaceId))).toBe(FREE);
});

it("does not let a member use up their own free claim on someone else's workspace", async () => {
  const member = { ...admin, userId: `user_${randomUUID()}`, isAdmin: false };
  expect(await getCreditBalance(member)).toBe(0);
  expect(await getCreditBalance(admin)).toBe(FREE);
  expect(await getCreditBalance(member)).toBe(FREE);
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

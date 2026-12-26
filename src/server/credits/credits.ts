import "server-only";
import { PLANS } from "@/config/plans";
import type { Prisma } from "@/generated/prisma/client";
import type { WorkspaceContext } from "@/server/auth/session";
import { getDb } from "@/server/db/client";

/**
 * The only code that changes a credit balance. Each change locks the workspace row, adds
 * one ledger entry with a unique key and updates the balance in the same transaction, so
 * parallel requests take turns and a repeated event changes nothing.
 *
 * Lock order: a transaction that also changes jobs or images locks the workspace first.
 */
export type Tx = Prisma.TransactionClient;

type Entry = {
  workspaceId: string;
  key: string;
  kind: "GRANT" | "EXPIRE" | "RESERVE" | "REFUND";
  amount: number;
  userId?: string;
};

/** NO KEY: adding a row that points to this workspace, such as a new chat, doesn't have to wait. */
export async function lockBalance(tx: Tx, workspaceId: string): Promise<number> {
  const [row] = await tx.$queryRaw<{ creditBalance: number }[]>`
    SELECT "creditBalance" FROM "Workspace" WHERE "id" = ${workspaceId} FOR NO KEY UPDATE`;
  if (!row) throw new Error("The workspace does not exist.");
  return row.creditBalance;
}

/** Returns false, and changes nothing, when this event is already in the ledger. */
async function record(tx: Tx, entry: Entry): Promise<boolean> {
  const balance = await lockBalance(tx, entry.workspaceId);
  const { count } = await tx.creditEntry.createMany({
    data: [{ ...entry, balanceAfter: balance + entry.amount }],
    skipDuplicates: true,
  });
  if (count === 0) return false;
  await tx.workspace.update({
    where: { id: entry.workspaceId },
    data: { creditBalance: balance + entry.amount },
  });
  return true;
}

/**
 * Takes credits before any paid work starts. False means the balance is too low and
 * nothing was taken. The caller creates its job in the same transaction.
 */
export async function reserveCredits(
  tx: Tx,
  input: { workspaceId: string; userId: string; jobId: string; amount: number },
): Promise<boolean> {
  if (!Number.isInteger(input.amount) || input.amount <= 0) throw new Error("Reserve a positive whole number.");
  if ((await lockBalance(tx, input.workspaceId)) < input.amount) return false;

  const recorded = await record(tx, {
    workspaceId: input.workspaceId,
    userId: input.userId,
    kind: "RESERVE",
    key: `reserve:${input.jobId}`,
    amount: -input.amount,
  });
  if (!recorded) throw new Error("This job already reserved its credits.");
  return true;
}

/** Gives back the credit for one image. Safe to repeat: an image is refunded once at most. */
export function refundImage(
  tx: Tx,
  input: { workspaceId: string; imageId: string; amount: number },
): Promise<boolean> {
  return record(tx, {
    workspaceId: input.workspaceId,
    kind: "REFUND",
    key: `refund:${input.imageId}`,
    amount: input.amount,
  });
}

/** Starts a period: unused credits end, then the new ones arrive. Safe to repeat. */
export async function startPeriod(
  tx: Tx,
  input: { workspaceId: string; period: string; credits: number },
): Promise<boolean> {
  const { workspaceId, period, credits } = input;
  const leftover = await lockBalance(tx, workspaceId);
  const key = `grant:${period}`;
  if (await tx.creditEntry.findUnique({ where: { workspaceId_key: { workspaceId, key } }, select: { id: true } })) {
    return false;
  }
  if (leftover > 0) {
    await record(tx, { workspaceId, kind: "EXPIRE", key: `expire:${period}`, amount: -leftover });
  }
  return record(tx, { workspaceId, kind: "GRANT", key, amount: credits });
}

/** Adds credits without ending unused ones, for an upgrade or the free ones. Safe to repeat. */
export function addToPeriod(
  tx: Tx,
  input: { workspaceId: string; period: string; credits: number },
): Promise<boolean> {
  return record(tx, {
    workspaceId: input.workspaceId,
    kind: "GRANT",
    key: `grant:${input.period}`,
    amount: input.credits,
  });
}

/** Ends the unused credits of a period that nothing follows. Safe to repeat. */
export async function endPeriod(tx: Tx, input: { workspaceId: string; period: string }): Promise<void> {
  const leftover = await lockBalance(tx, input.workspaceId);
  if (leftover === 0) return;
  await record(tx, {
    workspaceId: input.workspaceId,
    kind: "EXPIRE",
    key: `end:${input.period}`,
    amount: -leftover,
  });
}

/**
 * Free credits arrive once, the first time someone uses the workspace, so no scheduled job
 * has to run on time. One person funds one workspace only.
 */
async function grantFreeCredits(ctx: WorkspaceContext): Promise<void> {
  const db = getDb();
  const { workspaceId, userId } = ctx;

  // The usual case ends here, without taking a lock. Free credits were monthly at first
  // ("grant:free:2026-12"), and a workspace that got those has had its share.
  const granted = { workspaceId, kind: "GRANT", key: { startsWith: "grant:free" } } as const;
  if (await db.creditEntry.findFirst({ where: granted, select: { id: true } })) return;

  if (ctx.isAdmin) {
    // Either unique index can stop this row: the person has a workspace, or this one is funded.
    await db.freeCreditClaim.createMany({ data: [{ userId, workspaceId }], skipDuplicates: true });
  }
  if (!(await db.freeCreditClaim.findUnique({ where: { workspaceId }, select: { userId: true } }))) return;

  await db.$transaction(async (tx) => {
    await lockBalance(tx, workspaceId);
    // Read again under the lock: a payment may have arrived since, and its credits must stay.
    const { plan } = await tx.workspace.findUniqueOrThrow({ where: { id: workspaceId }, select: { plan: true } });
    if (plan === "free") await addToPeriod(tx, { workspaceId, period: "free", credits: PLANS.free.credits });
  });
}

/** False for a further team of someone whose free images already go to their first one. */
export async function getsFreeCredits(workspaceId: string): Promise<boolean> {
  return (await getDb().freeCreditClaim.count({ where: { workspaceId } })) > 0;
}

export async function getCreditBalance(ctx: WorkspaceContext): Promise<number> {
  const read = () =>
    getDb().workspace.findUniqueOrThrow({
      where: { id: ctx.workspaceId },
      select: { creditBalance: true, plan: true },
    });
  const workspace = await read();
  if (workspace.plan !== "free") return workspace.creditBalance;
  await grantFreeCredits(ctx);
  return (await read()).creditBalance;
}

import "server-only";
import type { WorkspaceContext } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { openTo } from "@/server/projects/projects";

/** Reads the ledger for people. Changing it belongs to credits.ts. */
export const HISTORY_PAGE = 50;

export type CreditLine = {
  id: string;
  what: string;
  detail: string | null;
  amount: number;
  userId: string | null;
  createdAt: Date;
};

const images = (count: number) => (count === 1 ? "1 image" : `${count} images`);

/** Who used how many images since the period began. Images that failed were given back and don't count. */
export async function getUsageByPerson(
  ctx: WorkspaceContext,
  now = new Date(),
): Promise<{ userId: string; images: number }[]> {
  const { planPeriodStart } = await getDb().workspace.findUniqueOrThrow({
    where: { id: ctx.workspaceId },
    select: { planPeriodStart: true },
  });
  const since = planPeriodStart ?? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  return getDb().$queryRaw`
    SELECT j."createdByUserId" AS "userId", COUNT(*)::int AS "images"
    FROM "GenerationJob" j JOIN "AdVersion" v ON v."jobId" = j."id"
    WHERE j."workspaceId" = ${ctx.workspaceId} AND j."createdAt" >= ${since} AND v."status" <> 'FAILED'
    GROUP BY 1 ORDER BY 2 DESC, 1`;
}

export async function listCreditHistory(
  ctx: WorkspaceContext,
  before?: string,
): Promise<{ lines: CreditLine[]; next: string | null }> {
  const db = getDb();
  const entries = await db.creditEntry.findMany({
    where: { workspaceId: ctx.workspaceId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: HISTORY_PAGE + 1, // One more than shown tells whether there is another page.
    ...(before && { cursor: { id: before }, skip: 1 }),
  });
  const shown = entries.slice(0, HISTORY_PAGE);

  const jobIds = shown.filter((entry) => entry.kind === "RESERVE").map((entry) => entry.key.slice("reserve:".length));
  // The amounts belong to the whole team. The words belong to the people in that chat.
  const jobs = await db.generationJob.findMany({
    where: { id: { in: jobIds }, project: openTo(ctx) },
    select: { id: true, prompt: true },
  });
  const prompts = new Map(jobs.map((job) => [`reserve:${job.id}`, job.prompt]));

  const label = {
    GRANT: () => "Images added by the plan",
    EXPIRE: () => "Unused images ended",
    RESERVE: (amount: number) => images(-amount),
    REFUND: () => "Given back for a photo that didn’t come out",
  };
  return {
    lines: shown.map(({ id, kind, key, amount, userId, createdAt }) => ({
      id,
      what: label[kind](amount),
      detail: prompts.get(key) ?? null,
      amount,
      userId,
      createdAt,
    })),
    next: entries.length > HISTORY_PAGE ? shown[shown.length - 1].id : null,
  };
}

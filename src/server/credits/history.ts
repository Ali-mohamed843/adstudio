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

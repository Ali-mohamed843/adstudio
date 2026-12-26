import "server-only";
import { clerkClient } from "@clerk/nextjs/server";
import { isClerkAPIResponseError } from "@clerk/nextjs/errors";
import { PLANS } from "@/config/plans";
import { addToPeriod, endPeriod, lockBalance, startPeriod } from "@/server/credits/credits";
import { getDb } from "@/server/db/client";
import { arePaidPlansOpen } from "./open";
import { toPlanState, type PlanState } from "./subscription";

/**
 * The only code that changes a workspace's plan. Clerk decides what was paid; this asks
 * Clerk for the current subscription and brings the workspace in line with it.
 *
 * A webhook is only a hint to look again. Its content is never applied, so repeated, late
 * or out-of-order deliveries all lead to the same result.
 */
export async function syncPlan(workspaceId: string): Promise<void> {
  // Checked here and not only on the page: a checkout can also be started without our buttons.
  if (!arePaidPlansOpen()) return;
  const clerk = await clerkClient();
  try {
    const subscription = await clerk.billing.getOrganizationBillingSubscription(workspaceId);
    await applyPlan(workspaceId, toPlanState(subscription.subscriptionItems, Date.now()));
  } catch (cause) {
    // No subscription, or a deleted workspace. Never a reason to take a paid plan away.
    if (isClerkAPIResponseError(cause) && cause.status === 404) return;
    throw cause;
  }
}

/** For pages: false when Clerk can't be asked, so the page can say so and still open. */
export async function trySyncPlan(workspaceId: string): Promise<boolean> {
  try {
    await syncPlan(workspaceId);
    return true;
  } catch (cause) {
    console.error("billing.sync_failed", { workspaceId, reason: (cause as Error).message });
    return false;
  }
}

/** Safe to repeat: each paid period has one ledger key, so its credits arrive once. */
export async function applyPlan(workspaceId: string, state: PlanState): Promise<void> {
  await getDb().$transaction(async (tx) => {
    await lockBalance(tx, workspaceId);
    const current = await tx.workspace.findUniqueOrThrow({ where: { id: workspaceId } });
    const update = (data: Partial<typeof current>) => tx.workspace.update({ where: { id: workspaceId }, data });

    if (state.plan === "free") {
      // Only a period that was paid for ends. Otherwise the credits are the free ones.
      if (current.planPeriodStart) {
        await endPeriod(tx, { workspaceId, period: `paid:${current.planPeriodStart.getTime()}` });
      }
      await update({ plan: "free", planPeriodStart: null, planPeriodEnd: null, planPastDue: false });
      return;
    }
    if (state.pastDue) {
      // The plan stays what was last paid for. A new one starts when its payment arrives.
      await update({ planPastDue: true });
      return;
    }
    // An answer that was read earlier but applied later must not undo a newer one.
    if (current.planPeriodStart && state.periodStart < current.planPeriodStart) return;

    const period = `paid:${state.itemId}:${state.periodStart.getTime()}`;
    const gained = PLANS[state.plan].credits - PLANS[current.plan].credits;
    const midPeriod = current.planPeriodEnd !== null && current.planPeriodEnd > state.periodStart;
    if (current.plan !== "free" && midPeriod && gained > 0) {
      await addToPeriod(tx, { workspaceId, period, credits: gained });
    } else {
      await startPeriod(tx, { workspaceId, period, credits: PLANS[state.plan].credits });
    }
    await update({
      plan: state.plan,
      planPeriodStart: state.periodStart,
      planPeriodEnd: state.periodEnd,
      planPastDue: false,
    });
  });
}

export async function getPlan(workspaceId: string) {
  return getDb().workspace.findUniqueOrThrow({
    where: { id: workspaceId },
    select: { plan: true, planPeriodEnd: true, planPastDue: true },
  });
}

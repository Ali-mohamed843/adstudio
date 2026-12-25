import "server-only";
import { PLANS, type PlanId } from "@/config/plans";

/** Turns Clerk's subscription into the few facts this app needs. Pure, so every state can be tested. */
export type SubscriptionItem = {
  id: string;
  status: string;
  periodStart: number;
  periodEnd: number | null;
  isFreeTrial: boolean;
  plan: { slug: string } | null;
};

export type PlanState =
  | { plan: "free" }
  | { plan: Exclude<PlanId, "free">; pastDue: true }
  | { plan: Exclude<PlanId, "free">; pastDue: false; itemId: string; periodStart: Date; periodEnd: Date | null };

/** Null for the free plan. Throws for a plan this app has no credits for, so it gets noticed. */
function paidPlan(item: SubscriptionItem): Exclude<PlanId, "free"> | null {
  const slug = item.plan?.slug.replace(/^org:/, "");
  if (slug === "free" || slug === "free_org") return null;
  if (slug && slug !== "free" && Object.hasOwn(PLANS, slug)) return slug as Exclude<PlanId, "free">;
  throw new Error(`Unknown plan "${slug}". Add it to src/config/plans.ts or fix its slug in Clerk.`);
}

export function toPlanState(items: SubscriptionItem[], now: number): PlanState {
  // A canceled item was paid for and stays usable until its period ends.
  const live = items
    .filter((item) => item.status === "active" || item.status === "canceled")
    .filter((item) => !item.isFreeTrial && (item.periodEnd === null || item.periodEnd > now))
    .flatMap((item) => ({ item, plan: paidPlan(item) }))
    .filter((entry) => entry.plan !== null)
    .sort((a, b) => b.item.periodStart - a.item.periodStart)[0];
  if (live?.plan) {
    const { id, periodStart, periodEnd } = live.item;
    return {
      plan: live.plan,
      pastDue: false,
      itemId: id,
      periodStart: new Date(periodStart),
      periodEnd: periodEnd === null ? null : new Date(periodEnd),
    };
  }

  for (const item of items) {
    const plan = item.status === "past_due" ? paidPlan(item) : null;
    if (plan) return { plan, pastDue: true };
  }
  return { plan: "free" };
}

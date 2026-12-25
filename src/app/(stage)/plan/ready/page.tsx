import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PLANS } from "@/config/plans";
import { Celebration } from "@/features/billing/celebration";
import { requireWorkspace } from "@/server/auth/session";
import { getPlan, trySyncPlan } from "@/server/billing/plan";
import { getCreditBalance } from "@/server/credits/credits";

export const metadata: Metadata = { title: "You’re all set" };

/** Checkout ends here. Opening this address gives nothing: it only shows what Clerk says was paid. */
export default async function PlanReadyPage() {
  const ctx = await requireWorkspace();
  const checked = await trySyncPlan(ctx.workspaceId);
  const { plan, planPastDue } = await getPlan(ctx.workspaceId);
  // Not paid, or not known yet: the plan page explains which.
  if (!checked || plan === "free" || planPastDue) redirect("/plan");
  return <Celebration images={await getCreditBalance(ctx)} plan={PLANS[plan].name} />;
}

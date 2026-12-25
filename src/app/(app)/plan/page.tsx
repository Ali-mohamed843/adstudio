import { PricingTable } from "@clerk/nextjs";
import type { Metadata } from "next";
import Link from "next/link";
import { clerkAppearance } from "@/components/clerk-appearance";
import { PLANS } from "@/config/plans";
import { requireWorkspace } from "@/server/auth/session";
import { getPlan, syncPlan } from "@/server/billing/plan";
import { getCreditBalance } from "@/server/credits/credits";

export const metadata: Metadata = { title: "Plan" };

const date = new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" });

export default async function PlanPage() {
  const ctx = await requireWorkspace();
  // Someone returning from checkout sees their plan at once, even if the webhook is late.
  const checked = await syncPlan(ctx.workspaceId).then(
    () => true,
    (cause: Error) => {
      console.error("billing.sync_failed", { workspaceId: ctx.workspaceId, reason: cause.message });
      return false;
    },
  );
  const credits = await getCreditBalance(ctx);
  const { plan, planPeriodEnd, planPastDue } = await getPlan(ctx.workspaceId);
  const { name, monthlyCredits, seats } = PLANS[plan];

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Plan</h1>

      <section className="rounded-panel bg-paper p-6">
        <h2 className="text-xl font-bold">{name}</h2>
        <p className="mt-1">
          {credits} credits left. The plan includes {monthlyCredits} credits a month and {seats} team members.
        </p>
        <p className="mt-1 text-sm text-ink-soft">
          Unused credits end {planPeriodEnd ? `on ${date.format(planPeriodEnd)}` : "with the calendar month"}. One credit
          makes one image.
        </p>
        {planPastDue && (
          <p role="alert" className="mt-3 text-danger">
            The last payment didn’t go through. New credits arrive once it is paid.
          </p>
        )}
        {!checked && (
          <p role="status" className="mt-3 text-sm text-ink-soft">
            We couldn’t check for recent payments. Reload the page in a minute if you just paid.
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 font-medium text-cobalt underline underline-offset-2">
          <Link href="/plan/history">Credit history</Link>
          {ctx.isAdmin && plan !== "free" && (
            <Link href="/workspace/organization-billing">Invoices and payment methods</Link>
          )}
        </div>
      </section>

      {ctx.isAdmin ? (
        <section aria-labelledby="plans" className="space-y-4">
          <h2 id="plans" className="text-xl font-bold">
            Change plan
          </h2>
          <PricingTable for="organization" newSubscriptionRedirectUrl="/plan" appearance={clerkAppearance} />
        </section>
      ) : (
        <p>Ask a workspace admin to change the plan.</p>
      )}
    </div>
  );
}

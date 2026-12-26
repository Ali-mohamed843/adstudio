import type { Metadata } from "next";
import Link from "next/link";
import { Page, PageHeading } from "@/components/page";
import { buttonStyles } from "@/components/ui/button";
import { PLANS, type PlanId } from "@/config/plans";
import { CancelPlanButton, ChoosePlanButton } from "@/features/billing/plan-buttons";
import { PlanCard } from "@/features/billing/plan-card";
import { requireWorkspace } from "@/server/auth/session";
import { getOffers } from "@/server/billing/offers";
import { arePaidPlansOpen } from "@/server/billing/open";
import { getPlan, trySyncPlan } from "@/server/billing/plan";
import { getCreditBalance, getsFreeCredits } from "@/server/credits/credits";
import { isWithinLimit } from "@/server/limits/rate-limit";

export const metadata: Metadata = { title: "Plan and images" };

const IDS = Object.keys(PLANS) as PlanId[];
const date = new Intl.DateTimeFormat("en", { day: "numeric", month: "long", timeZone: "UTC" });

export default async function PlanPage() {
  const ctx = await requireWorkspace();
  // Someone returning from checkout sees their plan at once, even if the webhook is late.
  const mayAsk = await isWithinLimit(ctx, "plan");
  const [checked, offers] = await Promise.all([mayAsk && trySyncPlan(ctx.workspaceId), getOffers()]);
  const credits = await getCreditBalance(ctx);
  const { plan: current, planPeriodEnd, planPastDue } = await getPlan(ctx.workspaceId);

  const isUnfunded = current === "free" && !(await getsFreeCredits(ctx.workspaceId));

  return (
    <Page>
      <PageHeading
        title="Pick your pace"
        note={`${credits} ${credits === 1 ? "image" : "images"} left${planPeriodEnd ? ` until ${date.format(planPeriodEnd)}` : ""}`}
      >
        <Link href="/plan/history" className={buttonStyles("secondary")}>
          Where your images went
        </Link>
      </PageHeading>

      {isUnfunded && (
        <p className="mb-5 rounded-2xl bg-lime-light px-4.5 py-3.5 font-semibold">
          The free images go to one team per person, and yours go to another team. This team needs a plan to shoot.
        </p>
      )}
      {planPastDue && (
        <p role="alert" className="mb-5 rounded-2xl bg-danger-wash px-4.5 py-3.5 font-semibold text-danger">
          The last payment didn’t go through. New images arrive once it is paid.
        </p>
      )}
      {!checked && (
        <p role="status" className="mb-5 rounded-2xl bg-mist px-4.5 py-3.5">
          We couldn’t check for recent payments. Reload the page in a minute if you just paid.
        </p>
      )}

      <ul className="grid gap-4.5 sm:grid-cols-[repeat(auto-fit,minmax(15.5rem,1fr))]">
        {IDS.map((plan, index) => {
          const offer = offers?.[plan];
          const isUpgrade = index > IDS.indexOf(current);
          return (
            <PlanCard key={plan} plan={plan} index={index} price={plan === "free" ? "$0" : (offer?.price ?? null)}>
              {plan === current ? (
                <p className="mt-auto grid min-h-13 place-items-center rounded-full font-semibold outline-soft">Your plan</p>
              ) : plan !== "free" && !arePaidPlansOpen() ? (
                <p className="mt-auto grid min-h-13 place-items-center rounded-full font-semibold outline-soft">Opening soon</p>
              ) : !ctx.isAdmin ? null : plan === "free" ? (
                <CancelPlanButton />
              ) : (
                offer && (
                  <ChoosePlanButton
                    clerkPlanId={offer.clerkPlanId}
                    label={`${isUpgrade ? "Go" : "Switch to"} ${PLANS[plan].name}`}
                    variant={plan === "pro" ? "primary" : "dark"}
                    isUpgrade={isUpgrade}
                  />
                )
              )}
            </PlanCard>
          );
        })}
      </ul>

      <p className="mt-6 max-w-160">
        One image is one new photo or one change. If a photo fails, the image comes back. Free images come once. Images
        from a paid plan arrive every month, and unused ones end with it.
      </p>
      {!ctx.isAdmin && <p className="mt-3 font-semibold">Ask a team admin to change the plan.</p>}
      {ctx.isAdmin && current !== "free" && (
        <Link href="/workspace/settings/organization-billing" className="mt-3 inline-flex min-h-11 items-center link">
          Invoices and payment methods
        </Link>
      )}
    </Page>
  );
}

import "server-only";
import { createClerkClient } from "@clerk/nextjs/server";
import { cacheLife } from "next/cache";
import { PLANS, type PlanId } from "@/config/plans";
import { env } from "@/server/config/env";

/** What each paid plan costs right now, and the id its checkout needs. */
export type Offer = { clerkPlanId: string; price: string };
export type Offers = Partial<Record<PlanId, Offer>>;

async function readOffers(): Promise<Offers> {
  "use cache";
  cacheLife("hours");
  // clerkClient() reads the request, which a cached function can't do.
  const clerk = createClerkClient({ secretKey: env.clerk().CLERK_SECRET_KEY });
  const { data } = await clerk.billing.getPlanList({ payerType: "org", limit: 50 });
  return Object.fromEntries(
    data.flatMap(({ id, slug, fee }) => {
      const plan = slug.replace(/^org:/, "");
      if (!fee || !Object.hasOwn(PLANS, plan)) return [];
      return [[plan, { clerkPlanId: id, price: `${fee.currencySymbol}${fee.amount / 100}` }]];
    }),
  );
}

/** Null when Clerk can't be asked. The page then says so instead of showing a wrong price. */
export async function getOffers(): Promise<Offers | null> {
  try {
    return await readOffers();
  } catch (cause) {
    console.error("billing.offers_failed", { reason: (cause as Error).message });
    return null;
  }
}

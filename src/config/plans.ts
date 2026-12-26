/**
 * What each plan includes. Prices live in the billing provider; these limits live here.
 * Paid credits arrive every month. The free ones arrive once.
 */
export const PLANS = {
  free: { name: "Free", credits: 5, seats: 3 },
  pro: { name: "Pro", credits: 150, seats: 3 },
  team: { name: "Team", credits: 500, seats: 10 },
} as const;

export type PlanId = keyof typeof PLANS;

/** One credit pays for one finished AI image. Failed images are refunded. */
export const CREDITS_PER_IMAGE = 1;

/** What each plan includes. Prices live in the billing provider; these limits live here. */
export const PLANS = {
  free: { name: "Free", monthlyCredits: 10, seats: 3 },
  pro: { name: "Pro", monthlyCredits: 150, seats: 3 },
  team: { name: "Team", monthlyCredits: 500, seats: 10 },
} as const;

export type PlanId = keyof typeof PLANS;

/** One credit pays for one finished AI image. Failed images are refunded. */
export const CREDITS_PER_IMAGE = 1;

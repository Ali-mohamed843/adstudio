import Link from "next/link";
import { Wordmark } from "@/components/wordmark";
import { PLANS } from "@/config/plans";
import { requireWorkspace } from "@/server/auth/session";
import { getPlan } from "@/server/billing/plan";
import { getCreditBalance } from "@/server/credits/credits";
import { AccountLink } from "./account-link";

export async function TopBar() {
  const ctx = await requireWorkspace();
  const [credits, { plan }] = await Promise.all([getCreditBalance(ctx), getPlan(ctx.workspaceId)]);
  const share = Math.min(1, credits / PLANS[plan].monthlyCredits);

  return (
    <header className="absolute inset-x-0 top-0 z-30 flex items-center gap-2 px-4 pt-3.5 sm:px-8 lg:px-14 lg:pt-6">
      <Wordmark href="/chats" className="mr-auto" />
      <Link href="/plan" className="flex min-h-11 items-center gap-2.5 rounded-full px-3 font-semibold transition-colors hover:bg-ink/8">
        <Gauge share={share} />
        <span>
          {credits} <span className="max-sm:sr-only">{credits === 1 ? "image" : "images"} left</span>
        </span>
      </Link>
      <AccountLink />
    </header>
  );
}

function Gauge({ share }: { share: number }) {
  return (
    <svg viewBox="0 0 36 36" aria-hidden className="size-8 -rotate-90">
      <circle cx="18" cy="18" r="18" className="fill-ink" />
      <circle cx="18" cy="18" r="11" fill="none" strokeWidth="5" className="stroke-pine-light" />
      <circle cx="18" cy="18" r="11" fill="none" strokeWidth="5" pathLength="1" strokeDasharray={`${share} 1`} className="stroke-lime" />
    </svg>
  );
}

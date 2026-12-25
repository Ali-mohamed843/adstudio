import type { ReactNode } from "react";
import { PLANS, type PlanId } from "@/config/plans";
import { cn } from "@/lib/cn";

const looks: Record<PlanId, string> = {
  free: "rounded-panel rounded-bl-sweep bg-paper text-ink",
  pro: "rounded-panel bg-ink text-lamp",
  team: "rounded-panel rounded-tr-sweep bg-gold text-ink",
};

type Props = { plan: PlanId; price: string | null; index: number; children: ReactNode };

export function PlanCard({ plan, price, index, children }: Props) {
  const { name, monthlyCredits, seats } = PLANS[plan];
  return (
    <li
      className={cn("flex min-h-84 animate-rise flex-col gap-2 p-7", looks[plan])}
      style={{ animationDelay: `${index * 0.08}s` }}
    >
      <h2 className="display text-[1.75rem]">{name}</h2>
      {price ? (
        <p>
          <span className="display text-[3.625rem]">{price}</span> a month
        </p>
      ) : (
        <p>The price can’t be shown right now.</p>
      )}
      <p className="mt-3 text-xl font-semibold">{monthlyCredits} images</p>
      <p className="mb-5">Up to {seats} people, unlimited chats</p>
      {children}
    </li>
  );
}

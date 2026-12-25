"use client";

import { CheckoutButton, SubscriptionDetailsButton } from "@clerk/nextjs/experimental";
import { Button, type ButtonVariant } from "@/components/ui/button";

type Props = { clerkPlanId: string; label: string; variant: ButtonVariant; isUpgrade: boolean };

/** Opens Clerk's checkout. Card details never touch this app. */
export function ChoosePlanButton({ clerkPlanId, label, variant, isUpgrade }: Props) {
  return (
    <CheckoutButton
      for="organization"
      planId={clerkPlanId}
      planPeriod="month"
      // A smaller plan starts when the paid period ends, so there is nothing to celebrate yet.
      newSubscriptionRedirectUrl={isUpgrade ? "/plan/ready" : "/plan"}
    >
      <Button variant={variant} className="mt-auto min-h-13 w-full">
        {label}
      </Button>
    </CheckoutButton>
  );
}

export function CancelPlanButton() {
  return (
    <SubscriptionDetailsButton for="organization">
      <Button variant="secondary" className="mt-auto min-h-13 w-full">
        Cancel my plan
      </Button>
    </SubscriptionDetailsButton>
  );
}

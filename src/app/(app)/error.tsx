"use client";

import { Button } from "@/components/ui/button";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="max-w-lg space-y-4">
      <h1 className="text-2xl font-bold">This page didn’t load</h1>
      <p className="text-ink-soft">Your saved work is safe. Try again, and check your connection if it keeps happening.</p>
      {error.digest && <p className="text-sm text-ink-soft">Error reference: {error.digest}</p>}
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}

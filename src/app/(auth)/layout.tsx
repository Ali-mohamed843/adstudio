import { Suspense } from "react";
import { Wordmark } from "@/components/wordmark";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 flex-col items-center gap-10 px-4 py-10">
      <Wordmark href="/" />
      {/* Clerk's catch-all screens read the URL, so they cannot be prerendered. */}
      <Suspense fallback={<p className="text-ink-soft">Loading…</p>}>{children}</Suspense>
    </main>
  );
}

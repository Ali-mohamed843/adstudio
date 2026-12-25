import { Suspense } from "react";
import { AppHeader } from "@/components/app-header";
import { CreditBalance } from "@/components/credit-balance";
import { Skeleton } from "@/components/ui/skeleton";

// No access check here on purpose: Next.js does not re-run a layout on every navigation.
// Each page calls requireWorkspace() itself.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader
        credits={
          <Suspense fallback={<Skeleton className="h-8 w-20" />}>
            <CreditBalance />
          </Suspense>
        }
      />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>
    </>
  );
}

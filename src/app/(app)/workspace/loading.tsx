import { Page } from "@/components/page";
import { Skeleton } from "@/components/ui/skeleton";

export default function TeamLoading() {
  return (
    <Page>
      <p role="status" className="sr-only">
        Loading your team
      </p>
      <Skeleton className="mb-8 h-16 max-w-md rounded-full" />
      <div className="flex max-w-205 flex-col gap-3">
        {[0, 1, 2].map((row) => (
          <Skeleton key={row} className="h-16" />
        ))}
      </div>
    </Page>
  );
}

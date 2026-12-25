import { Page } from "@/components/page";
import { Skeleton } from "@/components/ui/skeleton";

export default function HistoryLoading() {
  return (
    <Page>
      <p role="status" className="sr-only">
        Loading where your images went
      </p>
      <Skeleton className="mb-8 h-16 max-w-xl rounded-full" />
      <div className="flex max-w-3xl flex-col gap-3">
        {[0, 1, 2, 3, 4].map((row) => (
          <Skeleton key={row} className="h-14" />
        ))}
      </div>
    </Page>
  );
}

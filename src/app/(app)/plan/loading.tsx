import { Page } from "@/components/page";
import { Skeleton } from "@/components/ui/skeleton";

export default function PlanLoading() {
  return (
    <Page>
      <p role="status" className="sr-only">
        Loading the plans
      </p>
      <Skeleton className="mb-8 h-16 max-w-md rounded-full" />
      <div className="grid gap-4.5 sm:grid-cols-[repeat(auto-fit,minmax(15.5rem,1fr))]">
        <Skeleton className="h-84 rounded-bl-sweep" />
        <Skeleton className="h-84" />
        <Skeleton className="h-84 rounded-tr-sweep" />
      </div>
    </Page>
  );
}

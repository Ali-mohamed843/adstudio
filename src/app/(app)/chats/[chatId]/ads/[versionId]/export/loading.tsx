import { Page } from "@/components/page";
import { Skeleton } from "@/components/ui/skeleton";

export default function ExportLoading() {
  return (
    <Page>
      <p role="status" className="sr-only">
        Loading the ad
      </p>
      <Skeleton className="mb-6 h-12 max-w-2xl rounded-full" />
      <div className="flex flex-wrap items-start gap-8">
        <Skeleton className="aspect-square max-w-152 flex-[1.5_1_20rem] rounded-bl-[6.875rem]" />
        <div className="flex flex-[1_1_18rem] flex-col gap-5">
          {[0, 1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-20" />
          ))}
        </div>
      </div>
    </Page>
  );
}

import { Page } from "@/components/page";
import { Skeleton } from "@/components/ui/skeleton";

export default function PhotosLoading() {
  return (
    <Page>
      <Skeleton className="mb-8 h-14 w-72" />
      <div aria-busy className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-3.5 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="aspect-square" />
        ))}
      </div>
    </Page>
  );
}

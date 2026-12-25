import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="grid min-h-[calc(100dvh-10.5rem)] place-content-center" aria-busy>
      <Skeleton className="size-75 rounded-panel" />
    </div>
  );
}

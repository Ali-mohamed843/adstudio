import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="grid min-h-dvh place-content-center" aria-busy>
      <Skeleton className="size-75 rounded-panel rounded-bl-sweep" />
    </div>
  );
}

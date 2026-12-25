import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-6" aria-busy>
      <Skeleton className="h-10 w-40" />
      <Skeleton className="h-32" />
      <Skeleton className="h-96" />
    </div>
  );
}

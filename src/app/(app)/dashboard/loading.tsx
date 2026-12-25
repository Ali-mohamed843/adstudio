import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold tracking-tight">Projects</h1>
      <Skeleton className="h-18" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="h-32 rounded-panel" />
        ))}
      </div>
    </div>
  );
}

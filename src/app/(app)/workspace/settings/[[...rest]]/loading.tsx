import { Page } from "@/components/page";
import { Skeleton } from "@/components/ui/skeleton";

export default function TeamSettingsLoading() {
  return (
    <Page>
      <p role="status" className="sr-only">
        Loading your team settings
      </p>
      <Skeleton className="mb-8 h-16 max-w-md rounded-full" />
      <Skeleton className="h-96" />
    </Page>
  );
}

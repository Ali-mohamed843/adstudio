import { Skeleton } from "@/components/ui/skeleton";

export default function ChatLoading() {
  return (
    <div className="flex h-dvh overflow-hidden" aria-busy>
      <p role="status" className="sr-only">
        Loading the chat
      </p>
      <div className="flex max-w-4xl flex-1 flex-col gap-5 p-5 sm:p-7">
        <Skeleton className="h-11 w-1/2" />
        <Skeleton className="h-14 w-3/5" />
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <Skeleton key={item} className="aspect-square" />
          ))}
        </div>
        <Skeleton className="h-14 w-2/5 self-end" />
      </div>
      <div className="hidden w-72 shrink-0 bg-sun p-5 md:block lg:w-80 xl:w-93">
        <Skeleton className="aspect-square rounded-panel rounded-bl-sweep" />
      </div>
    </div>
  );
}

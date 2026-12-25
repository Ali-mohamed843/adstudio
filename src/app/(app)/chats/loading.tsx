import { Page, PageHeading } from "@/components/page";
import { Skeleton } from "@/components/ui/skeleton";

export default function ChatsLoading() {
  return (
    <Page>
      <PageHeading title="Your chats" />
      <div aria-busy className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-x-6 gap-y-8">
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="aspect-3/2 rounded-panel rounded-bl-sweep" />
        ))}
      </div>
    </Page>
  );
}

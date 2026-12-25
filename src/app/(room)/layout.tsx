import { Suspense } from "react";
import { RailContent } from "@/components/shell/rail";
import { RailAccount, RailNav } from "@/components/shell/rail-links";
import { Wordmark } from "@/components/wordmark";

// One open chat: the other chats stay beside it, one press away.
// No access check here on purpose: Next.js does not re-run a layout on every navigation.
// Each page calls requireWorkspace() itself.
export default function RoomLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <aside
        aria-label="Chats and menu"
        className="sticky top-0 hidden h-dvh w-68 shrink-0 flex-col gap-1 bg-ink px-3.5 pt-4 pb-3.5 text-lamp md:flex"
      >
        <Wordmark href="/chats" className="mb-2 px-2" />
        {/* The links read the address, which is only known for a real request. */}
        <Suspense fallback={<span className="flex-1" />}>
          <RailContent>
            <RailNav />
          </RailContent>
          <RailAccount />
        </Suspense>
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}

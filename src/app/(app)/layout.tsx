import { Suspense } from "react";
import { Dock } from "@/components/shell/dock";
import { TopBar } from "@/components/shell/top-bar";

// Every page except one open chat, which has its own frame in (room).
// No access check here on purpose: Next.js does not re-run a layout on every navigation.
// Each page calls requireWorkspace() itself.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh">
      <Suspense>
        <TopBar />
      </Suspense>
      <main className="pt-14 lg:pt-18">{children}</main>
      {/* The links read the address, which is only known for a real request. */}
      <Suspense>
        <Dock />
      </Suspense>
    </div>
  );
}

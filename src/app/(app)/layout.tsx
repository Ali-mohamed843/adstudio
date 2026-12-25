import { AppHeader } from "@/components/app-header";

// No access check here on purpose: Next.js does not re-run a layout on every navigation.
// Each page calls requireWorkspace() itself.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>
    </>
  );
}

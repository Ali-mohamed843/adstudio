import { Wordmark } from "@/components/wordmark";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-3 sm:px-6">
      <header>
        <Wordmark href="/" />
      </header>
      <main className="space-y-4 py-10 [&_h1]:text-3xl [&_h1]:font-bold [&_h2]:pt-4 [&_h2]:text-xl [&_h2]:font-bold">
        {children}
      </main>
    </div>
  );
}

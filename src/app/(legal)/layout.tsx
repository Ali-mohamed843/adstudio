import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="flex items-center justify-between px-4.5 py-5.5 sm:px-[clamp(1.125rem,4vw,3.5rem)]">
        <Wordmark href="/" />
        <Link href="/sign-in" className={buttonStyles("secondary")}>
          Sign in
        </Link>
      </header>
      <main className="mx-auto w-full max-w-3xl px-4.5 pt-10 pb-18 text-lg leading-relaxed [&_h1]:display [&_h1]:text-[clamp(2.75rem,6vw,5rem)] [&_h2]:mt-8.5 [&_h2]:mb-2.5 [&_h2]:display [&_h2]:text-[1.5625rem]">
        {children}
      </main>
    </>
  );
}

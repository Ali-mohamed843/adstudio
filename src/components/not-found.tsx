import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";

/** For a page that doesn't exist and for one this person may not open. The two look the same on purpose. */
export function NotFoundScreen() {
  return (
    <div className="flex min-h-dvh flex-col items-start justify-center gap-5 px-6 sm:px-18">
      <h1 className="animate-rise display text-[clamp(2.625rem,5.4vw,4.75rem)]">Nobody’s on this set</h1>
      <p className="max-w-md text-xl">
        This page doesn’t exist, or you’re not in this chat. Ask someone in the chat to add you.
      </p>
      <Link href="/chats" className={buttonStyles()}>
        Go to your chats
      </Link>
    </div>
  );
}

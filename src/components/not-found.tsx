import Image from "next/image";
import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";

/** For a page that doesn't exist and for one this person may not open. The two look the same on purpose. */
export function NotFoundScreen() {
  return (
    <div className="flex min-h-dvh flex-wrap">
      <div className="flex flex-[1_1_26rem] flex-col items-start justify-center gap-5 px-6 py-10 sm:px-[clamp(1.5rem,5vw,4.5rem)]">
        <h1 className="animate-rise display text-[clamp(2.625rem,5.4vw,4.75rem)]">Nobody’s on this set</h1>
        <p className="max-w-md text-xl">
          This page doesn’t exist, or you’re not in this chat. Ask someone in the chat to add you.
        </p>
        <Link href="/chats" className={buttonStyles()}>
          Go to your chats
        </Link>
      </div>
      <div className="relative m-4 min-h-95 flex-[1_1_24rem] overflow-hidden rounded-slab">
        <Image src="/studio/pool-wide.webp" alt="" fill sizes="50vw" className="origin-[0%_60%] scale-170 object-cover object-left" />
      </div>
    </div>
  );
}

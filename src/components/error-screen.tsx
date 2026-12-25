"use client";

import Image from "next/image";
import Link from "next/link";
import { Button, buttonStyles } from "@/components/ui/button";

type Props = { error: Error & { digest?: string }; reset: () => void };

export function ErrorScreen({ error, reset }: Props) {
  return (
    <div role="alert" className="flex min-h-dvh flex-wrap bg-night text-lamp">
      <div className="flex flex-[1_1_26rem] flex-col items-start justify-center gap-5 px-6 py-10 sm:px-[clamp(1.5rem,5vw,4.5rem)]">
        <h1 className="animate-rise display text-[clamp(2.625rem,5.4vw,4.75rem)]">The lights went out</h1>
        <p className="max-w-md text-xl">Something broke on our side. Your photos and images are safe.</p>
        <div className="flex flex-wrap gap-2.5">
          <Button onClick={reset}>Try again</Button>
          <Link href="/chats" className={buttonStyles("secondary")}>
            Go to your chats
          </Link>
        </div>
        {error.digest && <p className="text-sm">Error reference: {error.digest}</p>}
      </div>
      <div className="relative m-4 min-h-95 flex-[1_1_24rem] overflow-hidden rounded-slab">
        <Image src="/studio/dusk.webp" alt="" fill sizes="50vw" className="scale-105 object-cover blur-[5px] brightness-55" />
      </div>
    </div>
  );
}

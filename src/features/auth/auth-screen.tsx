import Image from "next/image";
import { Suspense, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Wordmark } from "@/components/wordmark";

type Props = { photo: "sunrise" | "dusk" | "pool"; caption: string; children: ReactNode };

/** Everything before the app: a photo on one side, one question on the other. */
export function AuthScreen({ photo, caption, children }: Props) {
  return (
    <main className="flex min-h-dvh flex-col md:flex-row">
      <div className="relative h-52 overflow-hidden rounded-br-sweep md:h-auto md:flex-[0_0_50%] md:rounded-none md:rounded-tr-wall">
        <Image src={`/studio/${photo}.webp`} alt="" fill priority sizes="(min-width: 768px) 50vw, 100vw" className="animate-spread object-cover" />
        <p className="absolute inset-x-10 bottom-9 hidden display text-[2.375rem] text-lamp [text-shadow:0_2px_24px_rgb(46_8_20/0.8)] md:block">
          {caption}
        </p>
      </div>
      <div className="flex min-w-0 flex-1 flex-col px-5 pt-7 pb-10 md:justify-center md:px-[clamp(1.5rem,6vw,5.625rem)] md:py-10">
        <div className="mx-auto w-full max-w-110">
          <Wordmark href="/" className="mb-6" />
          {/* Clerk's screens read the address, so they cannot be prerendered. */}
          <Suspense fallback={<Skeleton className="h-96" />}>{children}</Suspense>
        </div>
      </div>
    </main>
  );
}

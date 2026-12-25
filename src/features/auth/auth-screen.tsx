import Image from "next/image";
import { Suspense, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Wordmark } from "@/components/wordmark";
import { SampleTable } from "@/features/landing/sample-table";

type Props = { photo: "sunrise" | "dusk" | "pool"; caption: string; children: ReactNode };

/** Everything before the app: the turntable on one side, one question on the other. */
export function AuthScreen({ photo, caption, children }: Props) {
  return (
    <main className="flex min-h-dvh flex-col md:flex-row">
      <Image src={`/studio/${photo}.webp`} alt="" width={800} height={352} priority className="m-3 h-44 w-[calc(100%-1.5rem)] rounded-panel object-cover md:hidden" />
      <div className="relative m-4 overflow-hidden rounded-slab bg-mist max-md:hidden md:flex-[0_0_calc(50%-2rem)]">
        <p className="absolute inset-x-10 top-10 z-10 animate-tune display text-[clamp(1.75rem,3vw,2.75rem)]">{caption}</p>
        <SampleTable start={photo} className="[--table-foot:9.5rem] [--table-middle:50%] [--table-stand:min(17vw,38dvh)]" />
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

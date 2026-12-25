"use client";

import { TurnButtons, Turntable, type Stand } from "@/components/turntable/turntable";
import { useTurntable } from "@/components/turntable/use-turntable";
import { cn } from "@/lib/cn";

/** One product in the scenes people asked for: the idea of the app, to turn before signing up. */
const SAMPLES: (Stand & { ask: string })[] = [
  { id: "product", name: "Your photo", picture: "/studio/product.webp", ask: "One plain product photo" },
  { id: "sunrise", name: "Sunrise", picture: "/studio/sunrise.webp", ask: "“On wet sand at sunrise”" },
  { id: "dusk", name: "Dusk", picture: "/studio/dusk.webp", ask: "“Make it dusk, add shells”" },
  { id: "pool", name: "Pool", picture: "/studio/pool.webp", ask: "“Now by a sunny pool”" },
  { id: "yours", name: "Yours", isNew: true, href: "/sign-up", ask: "Your product, any scene" },
];

type Props = { start: "sunrise" | "dusk" | "pool"; className?: string };

export function SampleTable({ start, className }: Props) {
  const table = useTurntable(SAMPLES.map(({ id }) => id), SAMPLES.findIndex(({ id }) => id === start));
  return (
    <div className={cn("absolute inset-0 overflow-hidden", className)}>
      <Turntable stands={SAMPLES} table={table} label="One product in different scenes" />
      <div className="absolute bottom-5.5 left-(--table-middle,50%) z-10 flex -translate-x-1/2 items-center gap-3 font-semibold whitespace-nowrap">
        <TurnButtons table={table} before="Turn to the photo before" next="Turn to the next photo">
          <p aria-live="polite" className="w-54 text-center">
            {SAMPLES[table.front].ask}
          </p>
        </TurnButtons>
      </div>
    </div>
  );
}

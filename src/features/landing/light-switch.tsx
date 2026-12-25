"use client";

import Image from "next/image";
import { useState, type CSSProperties, type ReactNode } from "react";
import { AvatarStack } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";

/** `from` is where the light enters each photo, so the change starts at its own lamp. */
const LIGHTS = [
  { id: "sunrise", name: "Sunrise", from: "16% 29%", ground: "bg-sun" },
  { id: "dusk", name: "Dusk", from: "18% 33%", ground: "bg-[#f8ead6]" },
  { id: "pool", name: "Pool", from: "88% 6%", ground: "bg-[#f6f0d6]" },
];
const CREW = [
  { id: "mona", name: "Mona" },
  { id: "omar", name: "Omar" },
  { id: "karim", name: "Karim" },
];

/** The front page's first screen. One product, three lights: the idea of the app, to try before signing up. */
export function LightSwitch({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<{ now: number; before: number | null }>({ now: 0, before: null });
  const light = LIGHTS[shown.now];

  return (
    <section className={cn("flex flex-col-reverse transition-colors duration-1000 md:flex-row", light.ground)}>
      <div className="flex min-w-0 flex-[1_1_52%] flex-col justify-center gap-6.5 px-4.5 pt-9 pb-14 sm:px-[clamp(1.125rem,4vw,3.5rem)] md:py-24">
        {children}
        <fieldset className="animate-rise [animation-delay:0.3s]">
          <legend className="mb-3 font-semibold">Change the light yourself</legend>
          <div className="flex flex-wrap gap-2">
            {LIGHTS.map(({ id, name }, index) => (
              <button
                key={id}
                type="button"
                aria-pressed={index === shown.now}
                onClick={() => index !== shown.now && setShown({ now: index, before: shown.now })}
                className="flex min-h-13.5 items-center gap-2.5 rounded-full bg-paper p-1 pr-4.5 font-semibold transition-colors duration-500 aria-pressed:bg-ink aria-pressed:text-lamp"
              >
                <Image src={`/studio/${id}.webp`} alt="" width={46} height={46} className="size-11.5 rounded-full object-cover" />
                {name}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="relative aspect-square w-full overflow-hidden rounded-bl-sweep md:aspect-auto md:min-h-[min(48.75rem,100dvh)] md:flex-[1_1_48%] md:rounded-bl-wall">
        {[shown.before, shown.now].map((index, layer) => {
          if (index === null) return null;
          const { id, name, from } = LIGHTS[index];
          return (
            <Image
              key={id}
              src={`/studio/${id}.webp`}
              alt={layer === 1 ? `A sunscreen bottle in the light called ${name}` : ""}
              fill
              priority={index === 0}
              sizes="(min-width: 768px) 48vw, 100vw"
              className={cn("object-cover", layer === 1 && shown.before !== null && "z-1 animate-spread")}
              style={{ "--light-from": from } as CSSProperties}
            />
          );
        })}
        <span className="absolute right-6 bottom-6 z-2 flex animate-swing items-center gap-2.5 rounded-full bg-cream py-2 pr-3.5 pl-2 font-semibold [animation-delay:0.5s]">
          <AvatarStack people={CREW} />
          made this
        </span>
      </div>
    </section>
  );
}

"use client";

import { MoveHorizontal } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { AD_FORMATS } from "@/config/ads";
import type { VersionView } from "@/server/generation/versions";

/** Both photos fill the same frame. A slider, so arrow keys and touch work without extra code. */
export function Compare({ before, after }: { before: VersionView; after: VersionView }) {
  const [cut, setCut] = useState(50);
  const { width, height } = AD_FORMATS[after.format];
  return (
    <div
      className="relative mx-auto w-full overflow-hidden rounded-panel rounded-bl-sweep bg-stage"
      style={{ aspectRatio: `${width} / ${height}`, maxWidth: `calc((100dvh - 13rem) * ${width / height})` }}
    >
      <Image src={after.url!} alt={`After: ${after.message}`} fill unoptimized priority className="object-cover" />
      <Image
        src={before.url!}
        alt={`Before: ${before.message}`}
        fill
        unoptimized
        priority
        className="object-cover"
        style={{ clipPath: `inset(0 ${100 - cut}% 0 0)` }}
      />
      <span aria-hidden className="absolute inset-y-0 -ml-0.5 w-1 bg-lamp" style={{ left: `${cut}%` }}>
        <span className="absolute top-1/2 left-1/2 grid size-13 -translate-1/2 place-items-center rounded-full bg-lamp text-ink">
          <MoveHorizontal className="size-5.5" />
        </span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={cut}
        aria-label="Slide between before and after"
        onChange={(event) => setCut(event.target.valueAsNumber)}
        className="peer absolute inset-0 size-full cursor-ew-resize opacity-0"
      />
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] ring-tang ring-inset peer-focus-visible:ring-4" />
    </div>
  );
}

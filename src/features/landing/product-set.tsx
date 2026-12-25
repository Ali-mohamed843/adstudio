"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

/** One drawn product on four sets: the product's idea, shown rather than described. */
const sets = [
  {
    id: "morning",
    prompt: "On a sunlit kitchen counter with cut lemons",
    wall: "bg-set-butter",
    props: (
      <>
        <path d="M0 0h190L60 420H0z" fill="#fff" opacity=".28" />
        <circle cx="122" cy="356" r="34" fill="#fff6cf" stroke="#dba51f" strokeWidth="7" />
        <path d="M122 328v56M94 356h56M102 336l40 40M142 336l-40 40" stroke="#dba51f" strokeWidth="3" />
        <ellipse cx="292" cy="368" rx="40" ry="28" fill="#dba51f" />
      </>
    ),
  },
  {
    id: "forest",
    prompt: "Resting on wet stone deep in a fern forest",
    wall: "bg-set-moss",
    props: (
      <>
        <g stroke="#a9cdb3" strokeWidth="9" strokeLinecap="round" fill="none">
          <path d="M40 420C42 300 70 220 118 170M52 330l-44-22M62 280l-46-34M82 230l-38-42M56 330l50-10M70 280l48-6" />
          <path d="M372 420c0-110-22-190-62-236M364 330l42-26M354 280l44-38M336 236l30-40M360 330l-46-12M348 280l-42-8" />
        </g>
        <path d="M92 420c6-44 60-62 112-60s104 18 112 60z" fill="#2b4638" />
      </>
    ),
  },
  {
    id: "party",
    prompt: "At a summer party with paper confetti in the air",
    wall: "bg-set-coral",
    props: (
      <g>
        <path d="M58 72l24 12-10 14zM330 60l22 20-26 4zM102 180l20-8 2 18zM316 190l22 8-14 14zM60 280l22-4-6 20zM344 300l18 14-22 8z" fill="#ffe28a" />
        <path d="M140 56h20v9h-20zM268 100l16 12-6 8-16-12zM46 200l18 8-4 9-18-8zM352 236h20v9h-20z" fill="#fff" />
        <circle cx="96" cy="126" r="7" fill="#15202e" />
        <circle cx="306" cy="140" r="7" fill="#15202e" />
        <ellipse cx="200" cy="392" rx="150" ry="22" fill="#c64c3f" />
      </g>
    ),
  },
  {
    id: "sky",
    prompt: "Floating above the clouds in clear blue sky",
    wall: "bg-set-sky",
    props: (
      <g fill="#fff">
        <circle cx="70" cy="392" r="58" />
        <circle cx="148" cy="404" r="66" />
        <circle cx="244" cy="400" r="70" />
        <circle cx="336" cy="390" r="62" />
        <g opacity=".65">
          <circle cx="306" cy="98" r="22" />
          <circle cx="336" cy="92" r="28" />
          <circle cx="366" cy="102" r="20" />
        </g>
      </g>
    ),
  },
] as const;

export function ProductSet() {
  const [active, setActive] = useState<(typeof sets)[number]["id"]>("morning");

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-end">
      <div className="relative aspect-square overflow-hidden rounded-panel">
        {sets.map((set) => (
          <svg
            key={set.id}
            viewBox="0 0 400 420"
            preserveAspectRatio="xMidYMax slice"
            aria-hidden
            className={cn(
              "absolute inset-0 size-full transition-opacity duration-500",
              set.wall,
              set.id === active ? "opacity-100" : "opacity-0",
            )}
          >
            {set.props}
          </svg>
        ))}
        <svg
          viewBox="0 0 400 420"
          preserveAspectRatio="xMidYMax slice"
          role="img"
          aria-label={`Illustration of a bottle. ${sets.find((set) => set.id === active)?.prompt}.`}
          className="absolute inset-0 size-full"
        >
          <ellipse cx="204" cy="382" rx="74" ry="10" fill="#15202e" opacity=".25" />
          <rect x="176" y="86" width="48" height="44" rx="6" fill="#15202e" />
          <path d="M180 128h40c2 26 40 30 40 66v164c0 14-10 22-24 22h-72c-14 0-24-8-24-22V194c0-36 38-40 40-66z" fill="#fff" />
          <path d="M236 160c14 8 24 18 24 34v164c0 14-10 22-24 22h-14c12 0 18-8 18-22V194c0-14-2-24-4-34z" fill="#c9d0d7" />
          <rect x="140" y="222" width="120" height="96" fill="#2743d2" />
          <circle cx="200" cy="262" r="20" fill="#fff" />
          <path d="M168 298h64" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
        </svg>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-3 text-sm font-semibold">Pick a scene</legend>
        {sets.map((set) => (
          <label
            key={set.id}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control bg-paper px-3 py-2 text-sm leading-snug has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-cobalt"
          >
            <input
              type="radio"
              name="scene"
              checked={set.id === active}
              onChange={() => setActive(set.id)}
              className="sr-only"
            />
            <span aria-hidden className={cn("size-5 shrink-0 rounded-full", set.wall)} />
            {set.prompt}
          </label>
        ))}
      </fieldset>
    </div>
  );
}

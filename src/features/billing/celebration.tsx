"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, buttonStyles } from "@/components/ui/button";

const COLOURS = ["bg-lime-light", "bg-lamp", "bg-person-3", "bg-paper"];
const COUNT_MS = 1600;

/** Spread by arithmetic instead of chance, so the server and the browser draw the same pieces. */
const PIECES = Array.from({ length: 34 }, (_, i) => ({
  colour: COLOURS[i % COLOURS.length],
  style: {
    left: `${(i * 37) % 100}%`,
    width: 14 + ((i * 7) % 22),
    height: 18 + ((i * 11) % 34),
    borderRadius: i % 3 ? 4 : 20,
    animationDuration: `${3 + (i % 5) * 0.5}s`,
    animationDelay: `${(i % 9) * 0.22}s`,
  },
}));

/** The moment after paying: the new images are counted out under falling paper. */
export function Celebration({ images, plan }: { images: number; plan: string }) {
  const router = useRouter();
  const [run, setRun] = useState(0);
  const [count, setCount] = useState(0);

  // Pages opened before paying still hold the old number of images.
  useEffect(() => router.refresh(), [router]);

  useEffect(() => {
    let frame = 0;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    const step = (now: number) => {
      const done = still ? 1 : Math.min(1, (now - start) / COUNT_MS);
      setCount(Math.round(images * (1 - (1 - done) ** 3)));
      if (done < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [images, run]);

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-lime p-6 text-night">
      <div key={run} aria-hidden className="motion-only">
        {PIECES.map(({ colour, style }) => (
          <span key={style.left} className={`absolute -top-15 animate-fall ${colour}`} style={style} />
        ))}
      </div>
      <div className="relative text-center">
        <svg viewBox="0 0 84 84" className="mx-auto size-21 animate-pop" aria-hidden>
          <circle cx="42" cy="42" r="42" className="fill-night" />
          <path
            d="M25 43l12 12 23-26"
            strokeDasharray="60"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="animate-draw fill-none stroke-lime-light"
          />
        </svg>
        <p aria-hidden className="mt-3.5 mb-1 display text-[clamp(7.5rem,24vw,18.75rem)] tabular-nums">
          {count}
        </p>
        <h1 className="animate-rise display text-[clamp(1.6875rem,4vw,3rem)]">
          <span className="sr-only">{images} </span>images, ready to shoot
        </h1>
        <p className="mt-3.5 mb-5.5 animate-rise text-lg [animation-delay:0.2s]">
          You’re on {plan}. Your whole team can use them now.
        </p>
        <div className="flex animate-rise flex-wrap justify-center gap-2.5 [animation-delay:0.35s]">
          <Link href="/chats/new" className={buttonStyles("dark", "min-h-15 bg-night px-8 text-lg")}>
            Start shooting
          </Link>
          <Button variant="secondary" className="motion-only min-h-15 px-7 hover:bg-lime-light" onClick={() => setRun(run + 1)}>
            Celebrate again
          </Button>
        </div>
      </div>
    </main>
  );
}

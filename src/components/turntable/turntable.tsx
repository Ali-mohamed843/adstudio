"use client";

import { ArrowLeft, ArrowRight, Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/cn";
import styles from "./turntable.module.css";
import type { useTurntable } from "./use-turntable";

/** One photo standing on the table. */
export type Stand = {
  id: string;
  name: string;
  /** Without a picture the stand says so, unless it is the place for something new. */
  picture?: string;
  isNew?: boolean;
  /** Where the photo leads once it is in front. */
  href?: string;
};

type Props = {
  stands: Stand[];
  table: ReturnType<typeof useTurntable>;
  label: string;
  /** While the chats load: only the table, turning in. */
  isWaiting?: boolean;
  className?: string;
};

/** The table and what stands on it. It fills its parent; turntable.module.css says where it goes. */
export function Turntable({ stands, table, label, isWaiting, className }: Props) {
  const { turn, front, bring, isLive, hold } = table;
  // Up to five go all the way round. More would hide each other, so five are shown at a time.
  const places = Math.min(5, Math.max(3, stands.length));
  const room = {
    "--turn": turn,
    "--from": front - 2.4,
    "--step": `${360 / places}deg`,
    // Two never swap sides: with a third, empty place between them there is a way back.
    "--count": Math.max(3, stands.length),
  } as CSSProperties;

  return (
    <div className={cn(styles.stage, isLive && styles.live, "absolute inset-0", className)} style={room} {...hold}>
      <div aria-hidden>
        <div className={cn(styles.disc, "absolute -mb-3.5 aspect-square rounded-full bg-lime")} />
        <div className={cn(styles.disc, "absolute aspect-square rounded-full bg-ink bg-radial-[circle_at_50%_74%] from-pine-light via-pine via-38% to-ink to-74%")}>
          <Ticks className={styles.ticks} />
        </div>
      </div>
      {!isWaiting && (
        <ul aria-label={label}>
          {stands.map((stand, index) => {
            const isFront = index === front;
            return (
              <li
                key={stand.id}
                className={cn(styles.stand, "absolute", isAway(index - front, stands.length) && styles.away)}
                style={{ "--i": index } as CSSProperties}
              >
                {stand.picture && isFront && (
                  <span aria-hidden className={cn(styles.shine, "absolute inset-x-0 top-full mt-2.5 aspect-4/5 -scale-y-100 overflow-hidden rounded-slab")}>
                    <Photo src={stand.picture} />
                  </span>
                )}
                <Slab stand={stand} isFront={isFront} onBring={() => bring(index)} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function isAway(distance: number, count: number) {
  const around = Math.abs(distance);
  return Math.min(around, count - around) > 2;
}

type SlabProps = { stand: Stand; isFront: boolean; onBring: () => void };

/** At the side, the first press brings a photo to the front. In front, it opens. */
function Slab({ stand, isFront, onBring }: SlabProps) {
  const { name, picture, isNew, href } = stand;
  const look = cn(
    "relative grid aspect-4/5 w-full place-items-center overflow-hidden rounded-slab transition-shadow duration-500",
    isNew ? "bg-lime text-night" : "bg-pine text-lamp",
    isFront && "shadow-[0_0_0_4px_var(--color-ink),0_0_0_9px_var(--color-lime)]",
  );
  const face = (
    <>
      {picture ? <Photo src={picture} isFirst={isFront} /> : isNew ? <Plus className="size-2/5" strokeWidth={1.6} aria-hidden /> : <span className="font-semibold">No photo yet</span>}
      <span
        aria-hidden
        className={cn(
          "absolute inset-x-4.5 bottom-5 truncate rounded-full bg-ink px-3.5 py-2 text-center text-lg leading-tight font-semibold text-lamp transition-opacity duration-400 max-lg:hidden",
          isFront && "opacity-0",
        )}
      >
        {name}
      </span>
    </>
  );
  if (!href) {
    return (
      <button type="button" aria-label={name} aria-pressed={isFront} onClick={onBring} className={look}>
        {face}
      </button>
    );
  }
  return (
    <Link
      href={href}
      aria-label={name}
      aria-current={isFront || undefined}
      className={look}
      // Reaching a photo with the Tab key turns it to the front. A mouse press does that by itself.
      onFocus={(event) => event.currentTarget.matches(":focus-visible") && onBring()}
      onClick={(event) => {
        if (isFront || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        onBring();
      }}
    >
      {face}
    </Link>
  );
}

const Photo = ({ src, isFirst }: { src: string; isFirst?: boolean }) => (
  // Pictures of chats come from Cloudinary in the right size already.
  <Image src={src} alt="" fill sizes="(min-width: 64rem) 25vw, 54vw" unoptimized={!src.startsWith("/")} priority={isFirst} draggable={false} className="object-cover" />
);

const TICKS = Array.from({ length: 90 }, (_, index) => index * 4);

/** The marks around the edge of the table, seen from straight above. */
export function Ticks({ className }: { className?: string }) {
  return (
    <svg viewBox="-500 -500 1000 1000" className={cn("size-full", className)}>
      <circle r="385" fill="none" strokeWidth="3" className="stroke-lamp/28" />
      {TICKS.map((angle) => {
        const isLong = angle % 36 === 0;
        return (
          <line
            key={angle}
            x1="0"
            x2="0"
            y1={isLong ? -430 : -452}
            y2="-476"
            strokeWidth={isLong ? 7 : 3}
            transform={`rotate(${angle})`}
            className={isLong ? "stroke-lime" : "stroke-lamp/45"}
          />
        );
      })}
    </svg>
  );
}

type TurnButtonsProps = { table: ReturnType<typeof useTurntable>; before: string; next: string; children?: ReactNode };

/** The way to turn the table without dragging. What goes between the arrows is up to the page. */
export function TurnButtons({ table, before, next, children }: TurnButtonsProps) {
  const look =
    "grid size-14 shrink-0 place-items-center rounded-full bg-ink text-lamp transition-[scale,background-color] duration-300 ease-spring hover:bg-pine-light active:scale-88";
  return (
    <>
      <button type="button" aria-label={before} onClick={() => table.step(-1)} className={look}>
        <ArrowLeft className="size-6" aria-hidden />
      </button>
      {children}
      <button type="button" aria-label={next} onClick={() => table.step(1)} className={look}>
        <ArrowRight className="size-6" aria-hidden />
      </button>
    </>
  );
}

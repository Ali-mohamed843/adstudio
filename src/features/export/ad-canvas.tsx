"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { AD_FORMATS, type AdFormatId } from "@/config/ads";
import type { Headline } from "@/config/headline";
import { cn } from "@/lib/cn";
import { drawAd, loadFont, type Pictures } from "./draw-ad";

type Props = {
  pictures: Pictures;
  format: AdFormatId;
  headline: Headline;
  /** Makes the headline movable. Gets the place under the pointer, in percent. */
  onMove?: (place: { x: number; y: number }) => void;
  className?: string;
};

/** This close to the middle, in percent, the headline settles on it. */
const SNAP = 2.5;

export function AdCanvas({ pictures, format, headline, onMove, className }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<"loading" | "ready" | "failed">("loading");
  const [dragging, setDragging] = useState(false);
  const { width, height, label } = AD_FORMATS[format];
  const atMiddle = headline.placement[format].x === 50;

  useEffect(() => {
    let current = true;
    Promise.all([pictures(format), loadFont(headline)]).then(
      ([picture]) => {
        if (!current || !canvas.current) return;
        drawAd(canvas.current, { picture, format, headline });
        setView("ready");
      },
      () => current && setView("failed"),
    );
    return () => {
      current = false;
    };
  }, [pictures, format, headline]);

  function drag(event: PointerEvent<HTMLCanvasElement>) {
    if (!onMove) return;
    if (event.type === "pointerdown") {
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
    } else if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const box = event.currentTarget.getBoundingClientRect();
    const share = (at: number, size: number) => Math.min(100, Math.max(0, (at / size) * 100));
    const x = share(event.clientX - box.left, box.width);
    onMove({ x: Math.abs(x - 50) < SNAP ? 50 : x, y: share(event.clientY - box.top, box.height) });
  }

  return (
    <div
      className={cn("relative overflow-hidden bg-sage", className)}
      style={{ aspectRatio: `${width} / ${height}`, "--ratio": width / height } as CSSProperties}
    >
      <canvas
        ref={canvas}
        role="img"
        aria-label={`${label} ad${headline.text ? ` with the headline: ${headline.text}` : ""}`}
        onPointerDown={drag}
        onPointerMove={drag}
        onLostPointerCapture={() => setDragging(false)}
        className={cn(
          "size-full",
          onMove && "cursor-grab touch-none active:cursor-grabbing",
          view === "ready" ? "animate-develop" : "invisible",
        )}
      />
      {dragging && (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-y-0 left-1/2 border-l-2 border-dashed border-lime-light transition-opacity",
            atMiddle ? "opacity-100" : "opacity-40",
          )}
        />
      )}
      {view !== "ready" && (
        <p role="status" className="absolute inset-0 grid place-items-center p-6 text-center">
          {view === "loading" ? "Loading the picture" : "The picture couldn’t be loaded. Reload the page to try again."}
        </p>
      )}
    </div>
  );
}

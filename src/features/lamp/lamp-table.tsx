"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Ticks } from "@/components/turntable/turntable";
import type { Light } from "@/config/lamp";
import { cn } from "@/lib/cn";
import styles from "./lamp.module.css";
import { easeLight, lightStyle, placeLight } from "./light";
import { relight, type Shape } from "./relight";
import { useProduct } from "./use-product";

type Props = {
  picture: string;
  light: Light;
  /** Whose lamp it is. Without a name the lamp itself stays out of the picture. */
  owner?: string;
  /** Given when the lamp can be moved here, by dragging or with the arrow keys. */
  onMove?: (light: Light) => void;
  className?: string;
};

/** The hand moves in steps of a network message. This is how long the light takes to catch up. */
const CATCH_UP_MS = 70;

/** The product on its table, lit by one lamp. It fills its parent. */
export function LampTable({ picture, light, owner, onMove, className }: Props) {
  const product = useProduct(picture);
  const shape = product.status === "ready" ? product.shape : null;
  const table = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const shadow = useRef<HTMLCanvasElement>(null);
  const shown = useRef(light);
  // After the first paint the frames below own the style. React sees it never change.
  const [firstStyle] = useState(() => lightStyle(light) as CSSProperties);

  useEffect(() => {
    if (!shape) return;
    draw(shadow.current!, shape, shape.product.data);
    paint(canvas.current!, shape, shown.current); // At once, without waiting for a frame.
  }, [shape]);

  useEffect(() => {
    const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let last = performance.now();
    let frame = requestAnimationFrame(function step(time) {
      const share = isStill ? 1 : 1 - Math.exp(-Math.max(8, time - last) / CATCH_UP_MS);
      last = time;
      shown.current = easeLight(shown.current, light, share);
      for (const [name, value] of Object.entries(lightStyle(shown.current))) table.current?.style.setProperty(name, value);
      if (shape && canvas.current) paint(canvas.current, shape, shown.current);
      if (shown.current !== light) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [light, shape]);

  const drag = useLampDrag(light, onMove, () => table.current!.querySelector("[data-product]")!.getBoundingClientRect().height);

  return (
    <div
      ref={table}
      style={firstStyle}
      className={cn(styles.table, "absolute inset-0 overflow-hidden bg-night select-none", onMove && "cursor-grab touch-none active:cursor-grabbing", className)}
      {...(onMove && drag)}
    >
      <div className={cn(styles.spot, "absolute size-0")}>
        <div aria-hidden className={cn(styles.halo, "pointer-events-none rounded-full")} />
        <div aria-hidden className={cn(styles.rim, "-mb-3 rounded-[50%] bg-lime")} />
        <div aria-hidden className={cn(styles.top, "overflow-hidden rounded-[50%] bg-ink")}>
          <Ticks className={styles.ticks} />
          <div className={cn(styles.pool, "rounded-[50%]")} />
          <canvas ref={shadow} className={cn(styles.shadow, "max-w-none")} />
        </div>
        {owner && <div aria-hidden className={cn(styles.beam, "pointer-events-none")} />}
        <canvas
          ref={canvas}
          data-product
          role="img"
          aria-label="Your product in this light"
          className={cn(styles.product, "pointer-events-none max-w-none transition-opacity duration-500", !shape && "opacity-0")}
        />
        {owner && (
          <>
            <Lamp owner={owner} light={light} onMove={onMove} />
            <span className={cn(styles.owner, "pointer-events-none rounded-full bg-lamp px-3 py-0.5 font-semibold whitespace-nowrap text-ink")}>
              {owner}
            </span>
          </>
        )}
      </div>
      {product.status === "failed" && (
        <p role="alert" className="absolute inset-x-6 top-1/2 text-center font-semibold text-lamp">
          The product photo didn’t load. Reload the page to try again.
        </p>
      )}
    </div>
  );
}

const STEPS: Record<string, [number, number]> = {
  ArrowLeft: [-0.08, 0],
  ArrowRight: [0.08, 0],
  ArrowUp: [0, 0.08],
  ArrowDown: [0, -0.08],
};

function Lamp({ owner, light, onMove }: { owner: string; light: Light; onMove?: (light: Light) => void }): ReactNode {
  const look = cn(styles.phone, "border-3 border-stage");
  if (!onMove) return <span aria-hidden className={look} />;
  return (
    <button
      type="button"
      aria-label={`${owner}. Move it with the arrow keys`}
      className={cn(look, "cursor-grab active:cursor-grabbing")}
      onKeyDown={(event: KeyboardEvent) => {
        const step = STEPS[event.key];
        if (!step) return;
        event.preventDefault();
        onMove(placeLight(light, light.x + step[0], light.y + step[1]));
      }}
    />
  );
}

/** Moves the lamp with a finger or the mouse. `tall` is how many pixels one lamp unit is. */
export function useLampDrag(light: Light, onMove: ((light: Light) => void) | undefined, tall: () => number) {
  const drag = useRef<{ x: number; y: number; from: Light; tall: number } | null>(null);
  const letGo = () => {
    drag.current = null;
  };
  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.button !== 0 || !onMove) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { x: event.clientX, y: event.clientY, from: light, tall: tall() || 1 };
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const held = drag.current;
      if (!held || !onMove) return;
      const x = held.from.x + (event.clientX - held.x) / held.tall;
      const y = held.from.y - (event.clientY - held.y) / held.tall;
      onMove({ ...placeLight(light, x, y) });
    },
    onPointerUp: letGo,
    onPointerCancel: letGo,
  };
}

function draw(canvas: HTMLCanvasElement, { product }: Shape, data: Uint8ClampedArray<ArrayBuffer>) {
  if (canvas.width !== product.width) canvas.width = product.width;
  if (canvas.height !== product.height) canvas.height = product.height;
  canvas.getContext("2d")!.putImageData(new ImageData(data, product.width, product.height), 0, 0);
}

function paint(canvas: HTMLCanvasElement, shape: Shape, light: Light) {
  const lit = new Uint8ClampedArray(shape.product.data.length);
  relight(shape, light, lit);
  draw(canvas, shape, lit);
}

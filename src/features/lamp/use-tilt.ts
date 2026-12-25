import { useCallback, useEffect, useRef, useState } from "react";
import { movedSince, type Pose } from "./motion";

/** iPhones ask the person first. This is not in TypeScript's browser types. */
type AsksFirst = { requestPermission?: () => Promise<"granted" | "denied"> };

/** A phone that shares its motion does so many times a second. After this long, it won't. */
const SILENCE_MS = 1_200;

/**
 * How the phone is moved. `onMove` hears how far it went since the last start(). start()
 * must run in a press, which is when iPhones allow the question.
 */
export function useTilt(onMove: (moved: { x: number; y: number }) => void) {
  const [status, setStatus] = useState<"off" | "on" | "refused">("off");
  const base = useRef<Pose | null>(null);
  const report = useRef(onMove);
  useEffect(() => {
    report.current = onMove;
  }, [onMove]);

  useEffect(() => {
    if (status !== "on") return;
    let hasSpoken = false;
    const listen = ({ alpha, beta, gamma }: DeviceOrientationEvent) => {
      if (alpha === null || beta === null || gamma === null) return;
      hasSpoken = true;
      const pose = { alpha, beta, gamma };
      base.current ??= pose;
      report.current(movedSince(base.current, pose));
    };
    window.addEventListener("deviceorientation", listen);
    const silence = setTimeout(() => !hasSpoken && setStatus("refused"), SILENCE_MS);
    return () => {
      clearTimeout(silence);
      window.removeEventListener("deviceorientation", listen);
    };
  }, [status]);

  const start = useCallback(async () => {
    base.current = null; // However the phone is held now becomes the middle.
    try {
      const asks = (window.DeviceOrientationEvent as unknown as AsksFirst | undefined)?.requestPermission;
      setStatus(!asks || (await asks()) === "granted" ? "on" : "refused");
    } catch {
      setStatus("refused");
    }
  }, []);
  const stop = useCallback(() => setStatus("off"), []);

  return { status, start, stop };
}

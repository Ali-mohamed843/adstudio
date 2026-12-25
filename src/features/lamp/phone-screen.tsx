"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { FIRST_LIGHT, LAMP_COLORS, PHONE_SPEAKS_MS, type Light } from "@/config/lamp";
import { cn } from "@/lib/cn";
import type { LampSubject } from "@/server/lamp/lamp";
import { LampEnded } from "./lamp-ended";
import { LampTable, useLampDrag } from "./lamp-table";
import styles from "./lamp.module.css";
import { lightName, placeLight } from "./light";
import { LightControls } from "./light-controls";
import { createSender } from "./sender";
import { useTilt } from "./use-tilt";

const EYE = "relative shrink-0 overflow-hidden rounded-full ring-7 ring-ink [--lamp-foot:25%] [--lamp-tall:60cqh]";
/** How far a finger moves for one lamp unit, in pixels. */
const FINGER = 230;

export function PhoneScreen({ code, subject }: { code: string; subject: LampSubject }) {
  const [way, setWay] = useState<"motion" | "finger" | null>(null);
  const [isHeld, setIsHeld] = useState(false);
  const [light, setLight] = useState(FIRST_LIGHT);
  /** Where the light was when the phone started to move it. */
  const from = useRef(FIRST_LIGHT);

  const tilt = useTilt(({ x, y }) => setLight((now) => placeLight(now, from.current.x + x, from.current.y + y)));
  const isOn = way !== null;
  const link = useLink(code, light, isOn);
  useAwake(isOn);

  const byFinger = isOn && !isHeld && (way === "finger" || tilt.status === "refused");
  const drag = useLampDrag(light, byFinger ? setLight : undefined, () => FINGER);

  function followHand() {
    from.current = light;
    void tilt.start();
  }

  if (link === "ended") return <LampEnded />;
  if (!isOn) {
    return (
      <main className="flex min-h-dvh flex-col bg-cream px-5 pt-8 pb-5 text-lg">
        <div className={cn(EYE, "size-[min(18.75rem,40dvh)] self-center")}>
          <LampTable picture={subject.picture} light={light} />
        </div>
        <h1 className="mt-8 display text-[2.5rem]">This phone is your lamp</h1>
        <p className="mt-3.5">Tilt it and turn it like a light. Watch the big screen, not this one.</p>
        <p className="mt-3.5">Your phone may ask to share how it moves. We don’t use your camera or your location.</p>
        <div className="mt-auto flex flex-col gap-1.5 pt-6">
          <Button
            className="min-h-16"
            onClick={() => {
              setWay("motion");
              followHand();
            }}
          >
            Turn on the lamp
          </Button>
          <Button className="bg-transparent text-ink hover:bg-ink/10" onClick={() => setWay("finger")}>
            Move it with my finger
          </Button>
        </div>
      </main>
    );
  }

  const canHold = way === "motion" && tilt.status !== "refused";
  return (
    <main
      className={cn(styles.glow, "flex min-h-dvh touch-none flex-col items-center px-5 pt-5 pb-5 text-ink select-none")}
      style={{ "--glow": LAMP_COLORS[light.color].hex } as CSSProperties}
    >
      {/* The finger moves the light here. The controls below keep their own presses. */}
      <div className="flex w-full flex-col items-center" {...drag}>
        <p className="w-full truncate font-semibold">{subject.name}</p>
        <h1 className="mt-2 min-h-[2.08em] w-full display text-[1.75rem]">{lightName(light)}</h1>
        <div className={cn(EYE, "mt-5 size-[min(20rem,38dvh)]")}>
          <LampTable picture={subject.picture} light={light} />
        </div>
      </div>
      <LightControls light={light} onChange={setLight} className="mt-5 w-full" />
      <p role="status" className="mt-2 w-full text-lg">
        {link === "lost"
          ? "The big screen can’t hear this phone. Check that both are on the same Wi-Fi."
          : tilt.status === "refused" && way === "motion"
            ? "This phone isn’t sharing how it moves. Drag the picture with your finger instead."
            : isHeld
              ? "The light stays where it is. You can put your hand down."
              : byFinger
                ? "Drag the picture to move the light."
                : "Tilt and turn your phone, and watch the big screen."}
      </p>
      {canHold && (
        <Button
          variant="dark"
          aria-pressed={isHeld}
          className="mt-auto min-h-17 w-full text-lg"
          onClick={() => {
            if (isHeld) followHand();
            else tilt.stop();
            setIsHeld(!isHeld);
          }}
        >
          {isHeld ? "Move it again" : "Keep it here"}
        </Button>
      )}
    </main>
  );
}

/** Tells the big screen about every change, and now and then that this phone is still here. */
function useLink(code: string, light: Light, isOn: boolean) {
  const [state, setState] = useState<"fine" | "lost" | "ended">("fine");
  const newest = useRef(light);
  const [send] = useState(() =>
    createSender(async (next) => {
      try {
        const answer = await fetch(`/lamp/${code}/light`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(next),
          signal: AbortSignal.timeout(3_000),
        });
        setState(answer.ok ? "fine" : answer.status === 404 ? "ended" : "lost");
      } catch {
        setState("lost");
      }
    }),
  );

  useEffect(() => {
    newest.current = light;
    if (isOn) void send(light);
  }, [send, light, isOn]);

  useEffect(() => {
    if (!isOn) return;
    const timer = setInterval(() => void send(newest.current), PHONE_SPEAKS_MS);
    return () => clearInterval(timer);
  }, [send, isOn]);

  return state;
}

/** Nobody touches a lamp they are holding, so without this the screen would switch itself off. */
function useAwake(isOn: boolean) {
  useEffect(() => {
    if (!isOn || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let isDone = false;
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        lock = await navigator.wakeLock.request("screen");
        if (isDone) await lock.release();
      } catch {
        // A phone saving its battery may refuse. The lamp works until the screen turns off.
      }
    };
    void ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      isDone = true;
      document.removeEventListener("visibilitychange", ask);
      void lock?.release();
    };
  }, [isOn]);
}

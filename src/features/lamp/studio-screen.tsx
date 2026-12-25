"use client";

import { ArrowLeft, Smartphone } from "lucide-react";
import Link from "next/link";
import { Button, buttonStyles } from "@/components/ui/button";
import type { Light } from "@/config/lamp";
import type { LampSubject, Square } from "@/server/lamp/lamp";
import { LampTable } from "./lamp-table";
import { lightName } from "./light";
import { LightControls } from "./light-controls";
import { useStudioLamp } from "./use-studio-lamp";

/** Sized so that the lamp stays in view at the ends of its reach. */
const TABLE =
  "[--lamp-foot:44%] [--lamp-tall:min(30cqh,37cqw)] lg:[--lamp-foot:27%] lg:[--lamp-middle:66%] lg:[--lamp-tall:min(50cqh,26cqw)]";

/** While the words and the square need the room, the table stands small beside them. */
const TABLE_ASIDE =
  "[--lamp-foot:44%] [--lamp-tall:min(30cqh,44cqw)] max-lg:opacity-0 lg:[--lamp-foot:34%] lg:[--lamp-middle:79%] lg:[--lamp-tall:min(44cqh,17cqw)]";

/** Before anyone holds the lamp the room is dim, with one weak light overhead. */
const WAITING: Light = { x: 0, y: 1.2, color: 1, power: 0.35 };

/** The big screen: the product in the light of whoever holds the lamp. */
export function StudioScreen({ chatId, subject }: { chatId: string; subject: LampSubject }) {
  const { light, setLight, isLit, setIsLit, hasPhone, square } = useStudioLamp(chatId);

  return (
    <main className="relative h-dvh min-h-160 overflow-hidden bg-night text-lamp">
      <LampTable
        picture={subject.picture}
        light={isLit ? light : WAITING}
        owner={isLit ? "Your lamp" : undefined}
        onMove={isLit && !hasPhone ? setLight : undefined}
        className={isLit ? TABLE : TABLE_ASIDE}
      />
      <div className="pointer-events-none absolute inset-0 flex flex-col px-4 py-5 sm:px-[4%] [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_input]:pointer-events-auto">
        <Link href={`/chats/${chatId}`} className={buttonStyles("secondary", "self-start")}>
          <ArrowLeft className="size-4.5" aria-hidden />
          Back to the chat
        </Link>
        {isLit ? (
          <>
            <section aria-live="polite" className="mt-6 lg:mt-[7vh] lg:w-[36%]">
              <h1 className="display text-[clamp(2.125rem,3.8vw,3.625rem)]">{lightName(light)}</h1>
              <p className="mt-3 max-w-[24em] text-lg max-lg:hidden">This is a quick live sketch, and it’s free. No photo is made here yet.</p>
            </section>
            <div className="mt-auto flex flex-wrap items-end gap-4">
              {hasPhone ? (
                <p className="flex min-h-14 items-center gap-3 rounded-full bg-pine px-5 text-lg font-semibold">
                  <Smartphone className="size-5.5" aria-hidden />
                  Your phone holds the light
                </p>
              ) : (
                <>
                  <LightControls light={light} onChange={setLight} className="w-full max-w-90 rounded-panel bg-pine px-5 py-3" />
                  <Button variant="secondary" onClick={() => setIsLit(false)}>
                    <Smartphone className="size-5" aria-hidden />
                    Use my phone
                  </Button>
                </>
              )}
            </div>
          </>
        ) : (
          <>
            <BringPhone square={square} />
            <Button className="mt-auto self-start bg-pine text-lamp hover:bg-pine-light" onClick={() => setIsLit(true)}>
              Use my mouse instead
            </Button>
          </>
        )}
      </div>
    </main>
  );
}

function BringPhone({ square }: { square: Square | null | undefined }) {
  return (
    <section className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-center lg:my-auto lg:w-[54%] lg:gap-11">
      {square && (
        <svg
          viewBox={`-3 -3 ${square.size + 6} ${square.size + 6}`}
          role="img"
          aria-label="Square code that opens the lamp on your phone"
          shapeRendering="crispEdges"
          className="w-48 shrink-0 rounded-panel bg-lamp fill-ink sm:w-60 lg:w-[min(18.75rem,24vw)]"
        >
          <path d={square.path} />
        </svg>
      )}
      <div className="max-w-[26em] text-lg">
        <h1 className="display text-[clamp(2.125rem,3.7vw,3.375rem)]">Your phone is the lamp</h1>
        {square === null ? (
          <p className="mt-4">
            Your phone can’t reach this computer yet. Run <code className="rounded-md bg-pine px-1.5 py-0.5 whitespace-nowrap">npm run dev:phone</code>{" "}
            on it, then reload this page.
          </p>
        ) : (
          <>
            <p className="mt-4">Point your phone’s camera at this square. Then tilt and turn the phone, and the light follows your hand.</p>
            <p className="mt-3">
              Your phone must be on the same Wi-Fi. It will warn that the page isn’t private, because this computer made its own certificate. Choose to go on.
            </p>
          </>
        )}
      </div>
    </section>
  );
}

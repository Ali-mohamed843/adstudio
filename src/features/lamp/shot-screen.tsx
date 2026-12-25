import Image from "next/image";
import Link from "next/link";
import { Button, buttonStyles } from "@/components/ui/button";
import { AD_FORMATS } from "@/config/ads";
import { lightName } from "@/lib/light-name";
import type { Shot } from "@/server/lamp/lamp";
import { LampTable } from "./lamp-table";

const { width, height } = AD_FORMATS.PORTRAIT;

const WORDS = {
  shooting: { title: "Shooting now", text: "You can put your phone down. This can take a minute." },
  ready: { title: "Lit by you", text: "The photo is in the chat too, where everyone can see it." },
  failed: { title: "It didn’t come out", text: "" },
};

type Props = {
  shot: Shot;
  picture: string;
  chatId: string;
  canShoot: boolean;
  error: string | undefined;
  onShootAgain: () => void;
  onMoveAgain: () => void;
};

/** The finished photo beside the light it was shot with. */
export function ShotScreen({ shot, picture, chatId, canShoot, error, onShootAgain, onMoveAgain }: Props) {
  const { title, text } = WORDS[shot.status];
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-7 bg-night px-4 py-7 text-lamp lg:flex-row lg:gap-[6%] lg:px-[4%]">
      <figure
        className="m-1 w-full max-w-[min(100%,calc((100dvh-6rem)*0.8))] shrink-0 overflow-hidden rounded-slab bg-stage halo lg:w-[46%]"
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        {shot.status === "ready" && (
          <Image
            src={shot.url}
            alt={`${shot.scene}. ${lightName(shot.light)}`}
            width={width}
            height={height}
            unoptimized
            className="size-full animate-develop object-cover"
          />
        )}
        {shot.status === "shooting" && (
          <div aria-hidden className="h-full animate-scan border-t-3 border-lime bg-linear-to-b from-lime/50 to-transparent to-45%" />
        )}
        {shot.status === "failed" && (
          <p className="flex h-full items-end p-7 text-lg font-semibold">Your image is back. This one cost nothing.</p>
        )}
      </figure>
      <div className="w-full max-w-120 text-lg lg:w-[38%]">
        <div aria-live="polite">
          <h1 className="display text-[clamp(2.375rem,4.4vw,4.125rem)]">{title}</h1>
          <p className="mt-4">{shot.status === "failed" ? shot.message : text}</p>
        </div>
        <figure className="mt-8 flex items-center gap-5.5">
          <div className="relative m-1.5 size-37 shrink-0 overflow-hidden rounded-full ring-7 ring-ink [--lamp-foot:25%] [--lamp-tall:60cqh]">
            <LampTable picture={picture} light={shot.light} />
          </div>
          <figcaption>
            <b>Your light</b>
            <br />
            {lightName(shot.light)}
          </figcaption>
        </figure>
        <div className="mt-9 flex flex-wrap gap-2.5">
          {shot.status === "ready" && (
            <Link href={`/chats/${chatId}`} className={buttonStyles("primary", "min-h-14")}>
              See it in the chat
            </Link>
          )}
          {shot.status !== "shooting" && (
            <>
              <Button variant={shot.status === "ready" ? "secondary" : "primary"} className="min-h-14" onClick={onMoveAgain}>
                Move the light again
              </Button>
              <Button variant="secondary" className="min-h-14" disabled={!canShoot} onClick={onShootAgain}>
                Shoot again, 1 image
              </Button>
            </>
          )}
        </div>
        {error && (
          <p role="alert" className="mt-3 font-semibold">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}

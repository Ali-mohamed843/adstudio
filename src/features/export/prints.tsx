"use client";

import { ArrowLeft, Download } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Button, buttonStyles } from "@/components/ui/button";
import { AD_FORMATS, type AdFormatId } from "@/config/ads";
import { cn } from "@/lib/cn";

export type Print = { format: AdFormatId; url: string };

/** The swing turns the outer box, so the tilt sits on the paper inside it. */
const HANGING: Record<AdFormatId, { place: string; tilt: string }> = {
  PORTRAIT: { place: "order-1 w-[min(42%,14.5rem)]", tilt: "-rotate-5" },
  LANDSCAPE: { place: "order-2 w-[min(92%,28.75rem)]", tilt: "rotate-2" },
  SQUARE: { place: "order-3 w-[min(46%,17rem)]", tilt: "rotate-5" },
};

type Props = { prints: Print[]; type: string; chatHref: string; onAgain: () => void; onClose: () => void };

/** After a download: the finished ads hang up like fresh prints. */
export function Prints({ prints, type, chatHref, onAgain, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  const one = prints.length === 1;

  return (
    <dialog
      ref={dialog}
      aria-labelledby="prints-title"
      onClose={onClose}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-lime-light text-ink"
    >
      <div className="flex min-h-dvh flex-col gap-8 overflow-hidden px-4 pt-7 pb-12 sm:px-[clamp(1rem,4vw,3.5rem)]">
        <div className="flex flex-wrap gap-2.5">
          <Link href={chatHref} className={buttonStyles("secondary", "hover:bg-lamp")}>
            <ArrowLeft className="size-4.5" aria-hidden />
            Back to the chat
          </Link>
          <Button variant="secondary" className="hover:bg-lamp" onClick={() => dialog.current?.close()}>
            Change something
          </Button>
        </div>
        <ul className="flex flex-1 flex-wrap items-center justify-center gap-6.5">
          {prints.map(({ format, url }, index) => {
            const { label, width, height } = AD_FORMATS[format];
            return (
              <li key={format} className={cn("animate-swing", HANGING[format].place)} style={{ animationDelay: `${0.1 + index * 0.15}s` }}>
                <div className={cn("rounded-lg bg-paper p-2.5 pb-3.5 shadow-[0_18px_40px_rgb(10_26_19/0.35)]", HANGING[format].tilt)}>
                  <Image unoptimized src={url} alt={`The ${label.toLowerCase()} ad`} width={width} height={height} className="w-full rounded-[3px]" />
                  <p className="mt-2.5 text-center font-semibold">{label}</p>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-col items-center gap-4 text-center">
          <h2 id="prints-title" className="animate-rise display text-[clamp(2.25rem,5.4vw,4.625rem)]">
            Hot off the shoot
          </h2>
          <p className="text-lg">
            {one ? `Your ad is a ${type} file in your downloads.` : `Your three sizes are in one ZIP, as ${type} files.`}
          </p>
          <Button variant="dark" className="min-h-13 px-7" onClick={onAgain}>
            <Download className="size-5" aria-hidden />
            Download again
          </Button>
        </div>
      </div>
    </dialog>
  );
}

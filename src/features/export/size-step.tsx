"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AD_FORMATS, type AdFormatId } from "@/config/ads";
import type { Headline } from "@/config/headline";
import { CREDITS_PER_IMAGE } from "@/config/plans";
import { AdCanvas } from "./ad-canvas";
import type { FileType, Pictures } from "./draw-ad";

const FORMATS = Object.keys(AD_FORMATS) as AdFormatId[];
/** Wider pictures get more of the row, so all three end up about as high. */
const SHARE: Record<AdFormatId, string> = {
  SQUARE: "flex-[1_1_12rem]",
  PORTRAIT: "flex-[0.8_1_9.5rem]",
  LANDSCAPE: "flex-[1.78_1_17.5rem]",
};

type Props = {
  pictures: Pictures;
  headline: Headline;
  shotIn: AdFormatId;
  credits: number;
  fileType: FileType;
  onFileType: (type: FileType) => void;
  busy: boolean;
  extending: AdFormatId | null;
  onDownload: (formats: AdFormatId[]) => void;
  onExtend: (format: AdFormatId) => void;
};

export function SizeStep(props: Props) {
  const { pictures, headline, shotIn, credits, fileType, onFileType, busy, extending, onDownload, onExtend } = props;
  const canExtend = credits >= CREDITS_PER_IMAGE;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
        <p className="max-w-150 min-w-0 flex-[1_1_20rem]">
          The other sizes are cropped around your product for free. Extend a size to keep the whole scene: new scenery is
          painted in at the sides, and it arrives in the chat as a new photo.
        </p>
        <div role="group" aria-label="File type" className="flex gap-2">
          {(["png", "jpg"] as const).map((type) => (
            <Button key={type} variant="secondary" aria-pressed={fileType === type} onClick={() => onFileType(type)}>
              {type.toUpperCase()}
            </Button>
          ))}
        </div>
      </div>
      <ul className="flex flex-wrap items-end gap-5.5">
        {FORMATS.map((format) => {
          const { label, ratio } = AD_FORMATS[format];
          return (
            <li key={format} className={`min-w-0 ${SHARE[format]}`}>
              <AdCanvas pictures={pictures} format={format} headline={headline} className="rounded-photo" />
              <p className="mt-2.5">
                <b>{label}</b> {ratio}
                {format === shotIn && ", as it was shot"}
              </p>
              <div className="mt-2 flex min-h-24 flex-wrap content-start gap-2">
                <Button variant="secondary" disabled={busy} aria-label={`Download only the ${label.toLowerCase()}`} onClick={() => onDownload([format])}>
                  Only this one
                </Button>
                {format !== shotIn && (
                  <Button
                    variant="secondary"
                    disabled={!canExtend || extending !== null}
                    aria-label={`Extend the scene to ${label.toLowerCase()} for ${CREDITS_PER_IMAGE} image`}
                    onClick={() => onExtend(format)}
                  >
                    {extending === format ? "Starting" : `Extend, ${CREDITS_PER_IMAGE} image`}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {!canExtend && (
        <p className="mt-2">
          Your team has no images left, so extending has to wait.{" "}
          <Link href="/plan" className="link">
            See the plans
          </Link>
        </p>
      )}
    </>
  );
}

export { FORMATS };

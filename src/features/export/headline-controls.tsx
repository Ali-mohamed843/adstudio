"use client";

import type { ReactNode } from "react";
import { buttonStyles } from "@/components/ui/button";
import { inputStyles } from "@/components/ui/field";
import { AD_FORMATS, type AdFormatId } from "@/config/ads";
import { HEADLINE_FONTS, HEADLINE_MAX, type Headline, type Placement } from "@/config/headline";
import { cn } from "@/lib/cn";
import { FONTS } from "./fonts";

const ALIGNMENTS = [
  { id: "left", name: "Left" },
  { id: "center", name: "Centre" },
  { id: "right", name: "Right" },
] as const;
const INKS = [
  { name: "Cream", hex: "#fff7e8" },
  { name: "Yellow", hex: "#ffc94d" },
  { name: "Tangerine", hex: "#ff6a2b" },
  { name: "Wine", hex: "#2e0814" },
];
const [CREAM, , , WINE] = INKS;

type Props = {
  headline: Headline;
  format: AdFormatId;
  shotIn: AdFormatId;
  onChange: (part: Partial<Headline>) => void;
  onMove: (part: Partial<Placement>) => void;
};

export function HeadlineControls({ headline, format, shotIn, onChange, onMove }: Props) {
  const place = headline.placement[format];
  const { background, color } = headline;
  const colour = (to: string) =>
    // A box in the colour of the words would hide them.
    onChange({ color: to, ...(background === to && { background: boxFor(to) }) });

  return (
    <>
      <div>
        <label htmlFor="headline" className="mb-1.5 block font-semibold">
          Headline
        </label>
        <textarea
          id="headline"
          dir="auto"
          rows={2}
          maxLength={HEADLINE_MAX}
          value={headline.text}
          placeholder="Stay golden"
          aria-describedby="headline-note"
          onChange={(event) => onChange({ text: event.target.value })}
          className={cn(inputStyles, "resize-none py-3")}
        />
        <p id="headline-note" className="mt-1.5 text-sm">
          Drag it on the photo to move it.
        </p>
      </div>

      <Group legend="Letters" className="grid grid-cols-2 gap-2">
        {HEADLINE_FONTS.map((id) => {
          const { label, family } = FONTS[id];
          return (
            <button
              key={id}
              type="button"
              aria-pressed={headline.font === id}
              onClick={() => onChange({ font: id })}
              className={buttonStyles("secondary", "text-lg")}
              style={{
                fontFamily: family,
                fontWeight: id === "poster" || id === "serif" ? 400 : 800,
                fontStretch: id === "wide" ? "125%" : undefined,
              }}
            >
              {label}
            </button>
          );
        })}
      </Group>

      <Slider label="Size" min={3} max={20} step={0.5} value={place.size} onChange={(size) => onMove({ size })} />

      <Group legend="Colour" className="flex flex-wrap items-center gap-2.5">
        {INKS.map(({ name, hex }) => (
          <button
            key={hex}
            type="button"
            aria-label={name}
            aria-pressed={color === hex}
            onClick={() => colour(hex)}
            className="size-11.5 rounded-[0.625rem] outline-line transition-[border-radius] duration-300 aria-pressed:rounded-full"
            style={{ backgroundColor: hex }}
          />
        ))}
        <ColourInput label="Any other colour" value={color} onChange={colour} />
      </Group>

      <Group legend="Place" className="flex flex-wrap items-center gap-2">
        {ALIGNMENTS.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            aria-pressed={headline.align === id}
            onClick={() => onChange({ align: id })}
            className={buttonStyles("secondary")}
          >
            {name}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={background !== null}
          onClick={() => onChange({ background: background === null ? boxFor(color) : null })}
          className={buttonStyles("secondary")}
        >
          Box behind
        </button>
        {background !== null && (
          <ColourInput label="Colour of the box" value={background} onChange={(to) => onChange({ background: to })} />
        )}
      </Group>

      <details>
        <summary className="flex min-h-11 items-center link">Move it without dragging</summary>
        <Slider label="Across" min={0} max={100} step={1} value={place.x} onChange={(x) => onMove({ x })} />
        <Slider label="Down" min={0} max={100} step={1} value={place.y} onChange={(y) => onMove({ y })} />
      </details>
      <p className="text-sm">
        {format === shotIn
          ? "The other sizes follow this place until you move the headline in them."
          : `Size and place now change only the ${AD_FORMATS[format].label.toLowerCase()}.`}
      </p>
    </>
  );
}

const boxFor = (ink: string) => (ink === WINE.hex ? CREAM.hex : WINE.hex);

function Group({ legend, className, children }: { legend: string; className: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{legend}</legend>
      <div className={className}>{children}</div>
    </fieldset>
  );
}

function ColourInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <input
      type="color"
      aria-label={label}
      title={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="h-11.5 w-14 cursor-pointer rounded-full bg-paper px-2.5 outline-line"
    />
  );
}

type SliderProps = { label: string; min: number; max: number; step: number; value: number; onChange: (value: number) => void };

function Slider({ label, onChange, ...input }: SliderProps) {
  return (
    <label className="block font-semibold">
      {label}
      <input
        type="range"
        {...input}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        className="block h-11 w-full accent-tang"
      />
    </label>
  );
}

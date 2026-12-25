"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { AD_FORMATS, type AdFormatId } from "@/config/ads";
import { HEADLINE_FONTS, HEADLINE_MAX, type Headline, type HeadlineFont, type Placement } from "@/config/headline";
import { CREDITS_PER_IMAGE } from "@/config/plans";
import { extendAdAction } from "@/features/generation/actions";
import { cn } from "@/lib/cn";
import type { ExportData } from "@/server/headlines/headlines";
import { download, fileName, toZip } from "./download";
import { drawAd, loadFont, loadPicture, toFile, type FileType } from "./draw-ad";
import { FONTS } from "./fonts";
import { useAutosave } from "./use-autosave";

type Props = { projectId: string; projectName: string; credits: number; data: ExportData };

const FORMATS = Object.keys(AD_FORMATS) as AdFormatId[];
const ALIGNMENTS = ["left", "center", "right"] as const;
const SAVE_MESSAGES = {
  unchanged: "Changes to the headline save by themselves.",
  saving: "Saving…",
  saved: "Headline saved",
  failed: "The headline isn’t saved. Change it to try again.",
};
const field = "block w-full rounded-control border border-edge bg-paper px-3 py-2";

export function ExportEditor({ projectId, projectName, credits, data }: Props) {
  const router = useRouter();
  const canvas = useRef<HTMLCanvasElement>(null);
  const pictures = useRef(new Map<AdFormatId, Promise<HTMLImageElement>>());
  const extendRequest = useRef<{ format: AdFormatId; id: string } | null>(null);
  const [format, setFormat] = useState(data.format);
  const [headline, setHeadline] = useState(data.headline);
  const [fileType, setFileType] = useState<FileType>("png");
  const [view, setView] = useState<"loading" | "ready" | "failed">("loading");
  const [error, setError] = useState<string>();
  const [exporting, setExporting] = useState(false);
  const [extending, startExtending] = useTransition();
  const saveState = useAutosave(data.versionId, headline);

  const { width, height, label } = AD_FORMATS[format];
  const place = headline.placement[format];

  function picture(of: AdFormatId) {
    const known = pictures.current.get(of);
    if (known) return known;
    const loading = loadPicture(data.pictures[of]);
    pictures.current.set(of, loading);
    loading.catch(() => pictures.current.delete(of)); // A later try loads it again.
    return loading;
  }

  useEffect(() => {
    let current = true;
    Promise.all([picture(format), loadFont(headline)]).then(
      ([image]) => {
        if (!current || !canvas.current) return;
        drawAd(canvas.current, { picture: image, format, headline });
        setView("ready");
      },
      () => current && setView("failed"),
    );
    return () => {
      current = false;
    };
    // `picture` only reads refs and props that never change for one ad.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [format, headline]);

  const change = (part: Partial<Headline>) => setHeadline((now) => ({ ...now, ...part }));
  const move = (part: Partial<Placement>) =>
    setHeadline((now) => ({
      ...now,
      placement: { ...now.placement, [format]: { ...now.placement[format], ...part } },
    }));

  function choose(next: AdFormatId) {
    if (next === format) return;
    setView("loading");
    setError(undefined);
    setFormat(next);
  }

  function drag(event: PointerEvent<HTMLCanvasElement>) {
    if (event.type === "pointerdown") event.currentTarget.setPointerCapture(event.pointerId);
    else if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const box = event.currentTarget.getBoundingClientRect();
    const share = (at: number, size: number) => Math.min(100, Math.max(0, (at / size) * 100));
    move({ x: share(event.clientX - box.left, box.width), y: share(event.clientY - box.top, box.height) });
  }

  async function render(of: AdFormatId) {
    const [image] = await Promise.all([picture(of), loadFont(headline)]);
    const target = document.createElement("canvas");
    drawAd(target, { picture: image, format: of, headline });
    return {
      name: fileName(projectName, `${AD_FORMATS[of].width}x${AD_FORMATS[of].height}`, fileType),
      blob: await toFile(target, fileType),
    };
  }

  async function save(all: boolean) {
    setExporting(true);
    setError(undefined);
    try {
      if (all) {
        download(await toZip(await Promise.all(FORMATS.map(render))), fileName(projectName, "ads", "zip"));
      } else {
        const file = await render(format);
        download(file.blob, file.name);
      }
    } catch {
      setError("The file couldn’t be made. Check your connection and try again.");
    } finally {
      setExporting(false);
    }
  }

  function extend() {
    // Kept after a lost answer, so pressing again cannot pay twice.
    if (extendRequest.current?.format !== format) extendRequest.current = { format, id: crypto.randomUUID() };
    const input = { requestId: extendRequest.current.id, versionId: data.versionId, format };
    startExtending(async () => {
      try {
        const result = await extendAdAction(input);
        if (!result.ok) return setError(result.message);
        extendRequest.current = null;
        router.push(`/projects/${projectId}/ads/${result.versionId}`);
      } catch {
        setError("We couldn’t confirm the request. Press it again; you won’t be charged twice.");
      }
    });
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-4">
        <div role="group" aria-label="Format" className="flex flex-wrap gap-2">
          {FORMATS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === format}
              onClick={() => choose(id)}
              className={cn(
                "min-h-11 rounded-control border border-edge bg-paper px-4 text-sm font-medium",
                id === format && "border-cobalt text-cobalt",
              )}
            >
              {AD_FORMATS[id].label} {AD_FORMATS[id].ratio}
            </button>
          ))}
        </div>

        <div
          className="relative mx-auto max-h-[70vh] overflow-hidden rounded-panel bg-paper"
          style={{ aspectRatio: `${width} / ${height}`, maxWidth: `calc(70vh * ${width / height})` }}
        >
          <canvas
            ref={canvas}
            role="img"
            aria-label={`${label} ad${headline.text ? ` with the headline: ${headline.text}` : ""}`}
            onPointerDown={drag}
            onPointerMove={drag}
            className={cn("size-full cursor-move touch-none", view !== "ready" && "invisible")}
          />
          {view !== "ready" && (
            <p role="status" className="absolute inset-0 flex items-center justify-center p-6 text-center text-ink-soft">
              {view === "loading" ? "Loading the picture…" : "The picture couldn’t be loaded. Reload the page to try again."}
            </p>
          )}
        </div>

        {format !== data.format && (
          <div className="flex flex-wrap items-center gap-3 rounded-panel bg-paper p-4">
            <p className="min-w-56 flex-1 text-sm text-ink-soft">
              This is a free crop, so a large product can be cut off. AI can add more scene around the whole picture instead, as a new version.
            </p>
            <Button variant="secondary" onClick={extend} disabled={extending || credits < CREDITS_PER_IMAGE}>
              {extending ? "Starting…" : `Extend with AI for ${CREDITS_PER_IMAGE} credit`}
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-5 rounded-panel bg-paper p-4">
        <label className="block space-y-1 text-sm font-semibold">
          <span>Headline</span>
          <textarea
            dir="auto"
            rows={2}
            maxLength={HEADLINE_MAX}
            value={headline.text}
            onChange={(event) => change({ text: event.target.value })}
            className={cn(field, "text-base font-normal")}
          />
        </label>

        <label className="block space-y-1 text-sm font-semibold">
          <span>Font</span>
          <select
            value={headline.font}
            onChange={(event) => change({ font: event.target.value as HeadlineFont })}
            className={cn(field, "min-h-11 font-normal")}
          >
            {HEADLINE_FONTS.map((id) => (
              <option key={id} value={id}>
                {FONTS[id].label}
              </option>
            ))}
          </select>
        </label>

        <fieldset>
          <legend className="mb-1 text-sm font-semibold">Alignment</legend>
          <div className="flex gap-2">
            {ALIGNMENTS.map((align) => (
              <button
                key={align}
                type="button"
                aria-pressed={headline.align === align}
                onClick={() => change({ align })}
                className={cn(
                  "min-h-11 flex-1 rounded-control border border-edge text-sm font-medium capitalize",
                  headline.align === align && "border-cobalt text-cobalt",
                )}
              >
                {align}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm font-semibold">
          <label className="flex items-center gap-2">
            Text
            <input
              type="color"
              value={headline.color}
              onChange={(event) => change({ color: event.target.value })}
              className="h-11 w-12"
            />
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={headline.background !== null}
              onChange={(event) => change({ background: event.target.checked ? "#000000" : null })}
              className="size-5"
            />
            Box
          </label>
          {headline.background !== null && (
            <input
              type="color"
              aria-label="Box colour"
              value={headline.background}
              onChange={(event) => change({ background: event.target.value })}
              className="h-11 w-12"
            />
          )}
        </div>

        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-semibold">Size and place in {label.toLowerCase()}</legend>
          <Slider label="Size" min={3} max={20} step={0.5} value={place.size} onChange={(size) => move({ size })} />
          <Slider label="Across" min={0} max={100} step={1} value={place.x} onChange={(x) => move({ x })} />
          <Slider label="Down" min={0} max={100} step={1} value={place.y} onChange={(y) => move({ y })} />
          <p className="text-sm text-ink-soft">You can also drag the headline on the picture.</p>
        </fieldset>

        <p role="status" className={cn("text-sm text-ink-soft", saveState === "failed" && "text-danger")}>
          {SAVE_MESSAGES[saveState]}
        </p>

        <div className="space-y-3 border-t border-edge pt-4">
          <label className="block space-y-1 text-sm font-semibold">
            <span>File type</span>
            <select
              value={fileType}
              onChange={(event) => setFileType(event.target.value as FileType)}
              className={cn(field, "min-h-11 font-normal")}
            >
              <option value="png">PNG, best quality</option>
              <option value="jpg">JPG, smaller file</option>
            </select>
          </label>
          <Button className="w-full" onClick={() => save(false)} disabled={exporting || view !== "ready"}>
            {exporting ? "Preparing…" : `Download ${label.toLowerCase()}`}
          </Button>
          <Button variant="secondary" className="w-full" onClick={() => save(true)} disabled={exporting}>
            Download all formats as ZIP
          </Button>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

type SliderProps = {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
};

function Slider({ label, onChange, ...input }: SliderProps) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-sm">
      <span className="w-14">{label}</span>
      <input
        type="range"
        {...input}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        className="min-w-0 flex-1 accent-cobalt"
      />
    </label>
  );
}

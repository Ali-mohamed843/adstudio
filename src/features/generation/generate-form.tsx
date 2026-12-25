"use client";

import Image from "next/image";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { AD_FORMATS, MAX_VARIATIONS, SCENE_MAX, type AdFormatId } from "@/config/ads";
import { CREDITS_PER_IMAGE } from "@/config/plans";
import type { ProductPhotoView } from "@/server/photos/photos";
import { generateAdsAction } from "./actions";

type Props = { projectId: string; photos: ProductPhotoView[]; credits: number };

const option =
  "flex min-h-11 cursor-pointer items-center gap-2 rounded-control border border-edge px-3 text-sm font-medium has-checked:border-cobalt has-checked:bg-cobalt-wash has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-cobalt";

export function GenerateForm({ projectId, photos, credits }: Props) {
  const [scene, setScene] = useState("");
  const [format, setFormat] = useState<AdFormatId>("SQUARE");
  const [count, setCount] = useState(MAX_VARIATIONS);
  const [chosenPhoto, setChosenPhoto] = useState(photos[0].id);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  // One id per intent. It is kept after a lost answer, so pressing Generate again cannot pay twice.
  const request = useRef<{ id: string; key: string } | null>(null);

  // The chosen photo can be removed by a teammate.
  const photoId = photos.some((photo) => photo.id === chosenPhoto) ? chosenPhoto : photos[0].id;
  const cost = count * CREDITS_PER_IMAGE;
  const short = cost > credits;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setError(undefined);
    const input = { projectId, photoId, scene, format, count };
    const key = JSON.stringify(input);
    if (request.current?.key !== key) request.current = { id: crypto.randomUUID(), key };
    const requestId = request.current.id;

    startTransition(async () => {
      try {
        const result = await generateAdsAction({ ...input, requestId });
        if (!result.ok) return setError(result.message);
        request.current = null; // Confirmed. The next press is a new request.
      } catch {
        setError("We couldn’t confirm your request. Press Generate again; you won’t be charged twice.");
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5 rounded-panel bg-paper p-5 sm:p-6">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="scene" className="font-semibold">
          Describe the scene
        </label>
        <textarea
          id="scene"
          rows={3}
          value={scene}
          maxLength={SCENE_MAX}
          placeholder="On wet sand at sunrise, small waves behind it, warm low light"
          onChange={(event) => setScene(event.target.value)}
          className="rounded-control border border-edge p-3 placeholder:text-ink-soft"
        />
      </div>

      {photos.length > 1 && (
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">Product photo</legend>
          <div className="flex flex-wrap gap-2">
            {photos.map((photo, index) => (
              <label key={photo.id} className={option}>
                <input
                  type="radio"
                  name="photo"
                  className="sr-only"
                  checked={photo.id === photoId}
                  onChange={() => setChosenPhoto(photo.id)}
                />
                <Image src={photo.url} alt={`Product photo ${photos.length - index}`} width={48} height={48} unoptimized className="size-12 object-contain" />
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="flex flex-wrap gap-x-8 gap-y-4">
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">Format</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(AD_FORMATS) as AdFormatId[]).map((id) => (
              <label key={id} className={option}>
                <input type="radio" name="format" className="sr-only" checked={format === id} onChange={() => setFormat(id)} />
                <span
                  aria-hidden
                  className="h-5 rounded-xs border-2 border-current"
                  style={{ aspectRatio: `${AD_FORMATS[id].width} / ${AD_FORMATS[id].height}` }}
                />
                {AD_FORMATS[id].label} {AD_FORMATS[id].ratio}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">Variations</legend>
          <div className="flex gap-2">
            {Array.from({ length: MAX_VARIATIONS }, (_, i) => i + 1).map((n) => (
              <label key={n} className={option}>
                <input type="radio" name="count" className="sr-only" checked={count === n} onChange={() => setCount(n)} />
                {n}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="submit" disabled={pending || short}>
          {pending ? "Starting…" : `Generate ${count} ${count === 1 ? "ad" : "ads"}`}
        </Button>
        <p className="text-sm text-ink-soft">
          {short
            ? `This needs ${cost} credits and the workspace has ${credits}.`
            : `Uses ${cost} of ${credits} credits. Images that fail are refunded.`}
        </p>
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </form>
  );
}

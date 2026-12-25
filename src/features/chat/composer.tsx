"use client";

import { ImagePlus, X } from "lucide-react";
import Image from "next/image";
import { useRef, useState, useTransition, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { AD_FORMATS, MAX_VARIATIONS, type AdFormatId } from "@/config/ads";
import { MESSAGE_MAX } from "@/config/chat";
import { CREDITS_PER_IMAGE } from "@/config/plans";
import { PHOTO_ACCEPT, PHOTO_LIMITS } from "@/config/uploads";
import { editAdAction, generateAdsAction } from "@/features/generation/actions";
import { usePhotoUpload } from "@/features/photos/use-photo-upload";
import type { ProductPhotoView } from "@/server/photos/photos";
import { sendMessageAction } from "./actions";
import { getDraft, setDraft } from "./drafts";
import type { ChatPhoto } from "./types";

const FORMATS = Object.keys(AD_FORMATS) as AdFormatId[];
const IDEAS = ["Make it dusk", "Move it to a pool"];
const UNCONFIRMED = "We couldn’t confirm it. Press again; nothing is sent or paid twice.";

type Props = {
  projectId: string;
  productPhotos: ProductPhotoView[];
  credits: number;
  /** The photo a message changes. Without one, a message asks for new photos. */
  changing: ChatPhoto | undefined;
  onStopChanging: () => void;
};

export function Composer({ projectId, productPhotos, credits, changing, onStopChanging }: Props) {
  const [text, setText] = useState(() => getDraft(projectId));
  const [count, setCount] = useState(MAX_VARIATIONS);
  const [format, setFormat] = useState<AdFormatId>("SQUARE");
  const [chosen, setChosen] = useState<string>();
  const [error, setError] = useState<string>();
  const [doing, setDoing] = useState<"talk" | "shoot">();
  const [pending, startTransition] = useTransition();
  const box = useRef<HTMLTextAreaElement>(null);
  // One id per intent. It is kept after a lost answer, so pressing again can't send or pay twice.
  const request = useRef<{ id: string; key: string } | null>(null);

  // The chosen product photo can be removed by someone else.
  const productPhoto = productPhotos.find((photo) => photo.id === chosen) ?? productPhotos[0];
  const cost = (changing ? 1 : count) * CREDITS_PER_IMAGE;

  function write(value: string) {
    setText(value);
    setDraft(projectId, value);
    setError(undefined);
  }

  function run(what: "talk" | "shoot") {
    if (pending) return;
    const send = {
      talk: (requestId: string) => sendMessageAction({ requestId, projectId, text }),
      shoot: (requestId: string) =>
        changing
          ? editAdAction({ requestId, versionId: changing.id, instruction: text })
          : generateAdsAction({ requestId, projectId, photoId: productPhoto?.id, scene: text, format, count }),
    }[what];
    const key = JSON.stringify([what, text, changing?.id, productPhoto?.id, format, count]);
    if (request.current?.key !== key) request.current = { id: crypto.randomUUID(), key };
    const { id } = request.current;

    setDoing(what);
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await send(id);
        if (!result.ok) return setError(result.message);
        request.current = null; // Confirmed. The next press is a new request.
        write("");
      } catch {
        setError(UNCONFIRMED);
      }
    });
  }

  function onKeyDown(event: KeyboardEvent) {
    // Enter only talks, which is free. Photos need the button.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (text.trim()) run("talk");
  }

  return (
    <div className="rounded-[1.625rem] bg-paper p-3 text-ink outline-soft transition-shadow has-[textarea:focus]:shadow-[inset_0_0_0_2.5px_var(--color-tang)]">
      {changing && (
        <div className="flex w-fit animate-pop items-center gap-2.5 rounded-2xl bg-sun p-1.5 text-[0.9375rem]">
          <Image src={changing.small} alt="" width={40} height={40} unoptimized className="size-10 rounded-xl object-cover" />
          <span className="font-semibold">Changing this photo</span>
          <button
            type="button"
            aria-label="Make new photos instead"
            title="Make new photos instead"
            onClick={onStopChanging}
            className="grid size-10 place-items-center rounded-xl hover:bg-sand"
          >
            <X className="size-4.5" aria-hidden />
          </button>
        </div>
      )}
      <label htmlFor="say" className="sr-only">
        Your message
      </label>
      <textarea
        ref={box}
        id="say"
        rows={2}
        value={text}
        maxLength={MESSAGE_MAX}
        placeholder={changing ? "What should change in this photo?" : "Describe the next scene, or just talk"}
        onChange={(event) => write(event.target.value)}
        onKeyDown={onKeyDown}
        className="field-sizing-content block max-h-48 min-h-17 w-full resize-none bg-transparent px-2 pt-2 pb-1 text-lg leading-snug outline-none placeholder:text-ink-soft"
      />
      <div className="flex flex-wrap items-center gap-2">
        {changing ? (
          <div className="hidden gap-1.5 lg:flex">
            {IDEAS.map((idea) => (
              <Button
                key={idea}
                variant="secondary"
                className="min-h-11 px-4"
                onClick={() => {
                  write(idea);
                  box.current?.focus();
                }}
              >
                {idea}
              </Button>
            ))}
          </div>
        ) : (
          <>
            <ProductPhotos projectId={projectId} photos={productPhotos} chosenId={productPhoto?.id} onChoose={setChosen} />
            <Counts count={count} onChange={setCount} />
            <select
              aria-label="Shape"
              value={format}
              onChange={(event) => setFormat(event.target.value as AdFormatId)}
              className="min-h-11 rounded-full bg-transparent px-3 font-semibold outline-soft"
            >
              {FORMATS.map((id) => (
                <option key={id} value={id}>
                  {AD_FORMATS[id].label} {AD_FORMATS[id].ratio}
                </option>
              ))}
            </select>
          </>
        )}
        <div className="ml-auto flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={pending || !text.trim()} onClick={() => run("talk")}>
            {pending && doing === "talk" ? "Sending" : "Just say it"}
          </Button>
          <Button
            disabled={pending || !text.trim() || cost > credits || (!changing && !productPhoto)}
            onClick={() => run("shoot")}
          >
            {pending && doing === "shoot" ? "Starting" : `Shoot ${cost} ${cost === 1 ? "photo" : "photos"}`}
          </Button>
        </div>
      </div>
      {!changing && !productPhoto && <p className="mt-2 px-2 text-sm">Add a product photo to shoot with it.</p>}
      {credits > 0 && cost > credits && (
        <p className="mt-2 px-2 text-sm">
          The team has {credits} {credits === 1 ? "image" : "images"} left. Choose fewer photos.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 px-2 text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function Counts({ count, onChange }: { count: number; onChange: (count: number) => void }) {
  return (
    <div role="group" aria-label="How many photos" className="flex">
      {Array.from({ length: MAX_VARIATIONS }, (_, index) => index + 1).map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={n === count}
          aria-label={n === 1 ? "1 photo" : `${n} photos`}
          onClick={() => onChange(n)}
          className="size-11 rounded-full font-bold transition-colors hover:bg-sun aria-pressed:bg-ink aria-pressed:text-lamp"
        >
          {n}
        </button>
      ))}
    </div>
  );
}

type ProductPhotosProps = {
  projectId: string;
  photos: ProductPhotoView[];
  chosenId: string | undefined;
  onChoose: (id: string) => void;
};

/** Which product photo the new ads are made from, and a way to add another. */
function ProductPhotos({ projectId, photos, chosenId, onChoose }: ProductPhotosProps) {
  const input = useRef<HTMLInputElement>(null);
  const { state, busy, upload, checkAgain } = usePhotoUpload(async () => projectId);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {photos.map((photo, index) => (
        <button
          key={photo.id}
          type="button"
          aria-pressed={photo.id === chosenId}
          aria-label={`Use product photo ${photos.length - index}`}
          onClick={() => onChoose(photo.id)}
          className="size-11 overflow-hidden rounded-xl bg-cream ring-tang aria-pressed:ring-3"
        >
          <Image src={photo.url} alt="" width={44} height={44} unoptimized className="size-full object-contain" />
        </button>
      ))}
      {photos.length < PHOTO_LIMITS.perProject && (
        <button
          type="button"
          aria-label="Add a product photo"
          title="Add a product photo"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="grid size-11 place-items-center rounded-xl outline-soft transition-colors hover:bg-sun"
        >
          {state.step === "uploading" ? <span className="text-xs font-bold">{state.percent}%</span> : <ImagePlus className="size-5" aria-hidden />}
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept={PHOTO_ACCEPT}
        className="hidden"
        onChange={(event) => {
          void upload(event.target.files?.[0]);
          event.target.value = ""; // Lets the same file be chosen again after an error.
        }}
      />
      {state.step === "unconfirmed" && (
        <Button variant="secondary" className="min-h-11" onClick={checkAgain}>
          Check the upload again
        </Button>
      )}
      {state.step === "idle" && state.error && (
        <p role="alert" className="max-w-56 text-sm font-medium text-danger">
          {state.error}
        </p>
      )}
    </div>
  );
}

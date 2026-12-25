"use client";

import { ArrowLeft, Columns2, Download, Trash2, Type } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button, buttonStyles } from "@/components/ui/button";
import { LocalTime } from "@/components/ui/local-time";
import { AD_FORMATS } from "@/config/ads";
import { removePhotoAction } from "@/features/photos/actions";
import type { People } from "@/lib/people";
import type { ProductPhotoView } from "@/server/photos/photos";
import type { ChatPhoto } from "./types";

type Props = {
  projectId: string;
  photos: ChatPhoto[];
  total: number;
  selected: ChatPhoto | undefined;
  productPhotos: ProductPhotoView[];
  people: People;
  onSelect: (photoId: string) => void;
  onBack: () => void;
};

/** Everything made in this chat. The selected photo is large, with what can be done to it. */
export function PhotoSheet({ projectId, photos, total, selected, productPhotos, people, onSelect, onBack }: Props) {
  return (
    <>
      <Button variant="secondary" onClick={onBack} className="mb-4 md:hidden">
        <ArrowLeft className="size-4.5" aria-hidden />
        Back to the chat
      </Button>
      {selected ? (
        <>
          <Selected projectId={projectId} photo={selected} people={people} />
          <div className="mt-6 mb-2 flex items-center gap-3">
            <h2 className="display flex-1 text-[1.2rem]">
              {total} {total === 1 ? "photo" : "photos"} kept
            </h2>
            <Link href={`/chats/${projectId}/photos`} className="grid min-h-11 place-items-center link">
              See them big
            </Link>
          </div>
          <ul className="grid grid-cols-3 gap-2">
            {photos.map((photo) => (
              <li key={photo.id}>
                <button
                  type="button"
                  aria-pressed={photo.id === selected.id}
                  aria-label={`${photo.prompt}, asked for by ${people[photo.userId].name}`}
                  onClick={() => onSelect(photo.id)}
                  className="relative block aspect-square w-full animate-pop overflow-hidden rounded-control bg-stage ring-tang aria-pressed:ring-4"
                >
                  <Image src={photo.small} alt="" width={120} height={120} unoptimized className="size-full object-cover" />
                  <Avatar person={people[photo.userId]} className="absolute bottom-1.5 left-1.5 size-6 rounded-bl-sm text-[0.6875rem]" />
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <NothingYet />
      )}
      {productPhotos.length > 0 && <ProductPhotoList photos={productPhotos} />}
    </>
  );
}

function Selected({ projectId, photo, people }: { projectId: string; photo: ChatPhoto; people: People }) {
  const { width, height } = AD_FORMATS[photo.format];
  const href = `/chats/${projectId}/ads/${photo.id}`;
  // The photo that was here before stays underneath while the new one spreads over it.
  const [shown, setShown] = useState<{ now: ChatPhoto; before?: ChatPhoto }>({ now: photo });
  if (shown.now.id !== photo.id) setShown({ now: photo, before: shown.now });

  return (
    <>
      <div
        className="relative overflow-hidden rounded-panel rounded-bl-sweep bg-stage transition-[aspect-ratio] duration-500"
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        {[shown.before, shown.now].map(
          (layer, index) =>
            layer && (
              <Image
                key={layer.id}
                src={layer.large}
                alt={index === 1 ? layer.prompt : ""}
                fill
                unoptimized
                sizes="100vw"
                className={index === 1 ? "z-1 animate-spread object-cover" : "object-cover"}
              />
            ),
        )}
      </div>
      <p className="my-3 flex items-center gap-2 text-[0.9375rem]">
        <Avatar person={people[photo.userId]} className="size-7 text-xs" />
        <span>
          <span className="font-semibold">{people[photo.userId].name}</span> asked at <LocalTime at={photo.createdAt} />
        </span>
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Link href={`${href}/export`} className={buttonStyles("secondary", "min-h-11")}>
          <Type className="size-4.5" aria-hidden />
          Headline
        </Link>
        {photo.sourceId && (
          <Link href={href} className={buttonStyles("secondary", "min-h-11")}>
            <Columns2 className="size-4.5" aria-hidden />
            Compare
          </Link>
        )}
        <Link href={`${href}/export`} className={buttonStyles("primary", "min-h-11 px-3 nth-3:col-span-2")}>
          <Download className="size-4.5" aria-hidden />
          Download
        </Link>
      </div>
    </>
  );
}

function NothingYet() {
  return (
    <div className="space-y-3">
      <div aria-hidden className="grid grid-cols-2 gap-2.5">
        {["rounded-bl-[3.75rem]", "", "", "rounded-tr-[3.75rem]"].map((corner, index) => (
          <span key={index} className={`aspect-square rounded-[1.375rem] bg-sand dark-room:bg-plum ${corner}`} />
        ))}
      </div>
      <h2 className="pt-3 display text-2xl">Every photo stays here</h2>
      <p>All the photos made in this chat are kept on this side, with the name of whoever asked for them.</p>
    </div>
  );
}

function ProductPhotoList({ photos }: { photos: ProductPhotoView[] }) {
  return (
    <section aria-labelledby="product-photos" className="mt-7">
      <h2 id="product-photos" className="mb-2 display text-[1.2rem]">
        Your product
      </h2>
      <ul className="grid grid-cols-3 gap-2">
        {photos.map((photo, index) => (
          <ProductPhoto key={photo.id} photo={photo} label={`product photo ${photos.length - index}`} />
        ))}
      </ul>
    </section>
  );
}

function ProductPhoto({ photo, label }: { photo: ProductPhotoView; label: string }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      const result = await removePhotoAction(photo.id).catch(() => null);
      if (!result?.ok) setError(result?.message ?? "It wasn’t removed. Try again.");
    });
  }

  if (asking) {
    return (
      <li className="col-span-3 flex flex-wrap items-center gap-2 rounded-control bg-paper p-3 text-ink">
        <p className="flex-[1_1_10rem] text-sm">{error ?? "Remove this product photo? Ads made from it stay."}</p>
        <Button variant="secondary" className="min-h-11" disabled={pending} onClick={() => setAsking(false)}>
          Keep
        </Button>
        <Button variant="danger" className="min-h-11" disabled={pending} onClick={remove}>
          {pending ? "Removing" : "Remove"}
        </Button>
      </li>
    );
  }
  return (
    <li className="relative aspect-square overflow-hidden rounded-control bg-paper">
      <Image src={photo.url} alt={label} width={120} height={120} unoptimized className="size-full object-contain p-1.5" />
      {photo.canRemove && (
        <button
          type="button"
          aria-label={`Remove ${label}`}
          onClick={() => setAsking(true)}
          className="absolute right-0 bottom-0 grid size-11 place-items-center rounded-tl-xl bg-paper text-ink hover:bg-sun"
        >
          <Trash2 className="size-4.5" aria-hidden />
        </button>
      )}
    </li>
  );
}

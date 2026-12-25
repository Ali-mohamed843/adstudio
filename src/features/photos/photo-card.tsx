"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { ProductPhotoView } from "@/server/photos/photos";
import { removePhotoAction } from "./actions";

export function PhotoCard({ photo, label }: { photo: ProductPhotoView; label: string }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      const result = await removePhotoAction(photo.id).catch(() => null);
      if (!result?.ok) setError(result?.message ?? "The photo wasn’t removed. Try again.");
    });
  }

  return (
    <figure className="flex flex-col overflow-hidden rounded-panel bg-paper">
      {/* Cloudinary already resizes and picks the format, so Next.js must not do it again. */}
      <Image
        src={photo.url}
        alt={label}
        width={photo.width}
        height={photo.height}
        unoptimized
        className="aspect-square w-full object-contain p-3"
      />
      <figcaption className="flex min-h-14 flex-wrap items-center gap-2 border-t border-edge px-4 py-2 text-sm">
        <span className="mr-auto text-ink-soft">
          {photo.width} × {photo.height}
        </span>
        {photo.canRemove &&
          (confirming ? (
            <>
              <Button variant="secondary" disabled={pending} onClick={() => setConfirming(false)}>
                Keep
              </Button>
              <Button variant="danger" disabled={pending} onClick={remove}>
                {pending ? "Removing…" : "Remove photo"}
              </Button>
            </>
          ) : (
            <Button variant="secondary" aria-label={`Remove ${label}`} onClick={() => setConfirming(true)}>
              Remove
            </Button>
          ))}
        {error && (
          <p role="alert" className="w-full text-danger">
            {error}
          </p>
        )}
      </figcaption>
    </figure>
  );
}

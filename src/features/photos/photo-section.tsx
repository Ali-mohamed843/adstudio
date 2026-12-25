import { PHOTO_LIMITS, PHOTO_MESSAGES } from "@/config/uploads";
import type { ProductPhotoView } from "@/server/photos/photos";
import { PhotoCard } from "./photo-card";
import { PhotoUpload } from "./photo-upload";

export function PhotoSection({ projectId, photos }: { projectId: string; photos: ProductPhotoView[] }) {
  return (
    <section aria-labelledby="photos-title" className="space-y-4">
      <div>
        <h2 id="photos-title" className="text-xl font-bold">
          Product photos
        </h2>
        <p className="mt-1 max-w-2xl text-ink-soft">
          Use a sharp, well-lit photo with the whole product and its label in view. Your ads are built from it.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {photos.length < PHOTO_LIMITS.perProject ? (
          <PhotoUpload projectId={projectId} />
        ) : (
          <p className="rounded-panel border border-edge p-6 text-ink-soft">{PHOTO_MESSAGES.limit}</p>
        )}
        {photos.map((photo, index) => (
          <PhotoCard key={photo.id} photo={photo} label={`Product photo ${photos.length - index}`} />
        ))}
      </div>
    </section>
  );
}

import Image from "next/image";
import { AD_FORMATS } from "@/config/ads";
import type { AdView, JobView } from "@/server/generation/jobs";
import type { ProductPhotoView } from "@/server/photos/photos";
import { GenerateForm } from "./generate-form";
import { RefreshWhilePending } from "./refresh-while-pending";

function Ad({ ad, format, label }: { ad: AdView; format: JobView["format"]; label: string }) {
  const { width, height } = AD_FORMATS[format];
  return (
    <li className="overflow-hidden rounded-panel bg-paper" style={{ aspectRatio: `${width} / ${height}` }}>
      {ad.url ? (
        // Cloudinary already resizes it.
        <Image src={ad.url} alt={label} width={width} height={height} unoptimized className="size-full object-cover" />
      ) : ad.status === "PENDING" ? (
        <p className="flex size-full animate-pulse items-center justify-center bg-edge/50 text-sm text-ink-soft">Making this ad…</p>
      ) : (
        <p className="flex size-full flex-col items-center justify-center gap-1 p-4 text-center text-sm">
          <span className="text-danger">{ad.failure}</span>
          <span className="text-ink-soft">Your credit was returned.</span>
        </p>
      )}
    </li>
  );
}

type Props = { projectId: string; photos: ProductPhotoView[]; jobs: JobView[]; credits: number };

export function AdSection({ projectId, photos, jobs, credits }: Props) {
  const making = jobs.flatMap((job) => job.ads).filter((ad) => ad.status === "PENDING").length;
  return (
    <section aria-labelledby="ads-title" className="space-y-6">
      <h2 id="ads-title" className="text-xl font-bold">
        Ads
      </h2>
      {photos.length > 0 ? (
        <GenerateForm projectId={projectId} photos={photos} credits={credits} />
      ) : (
        <p className="rounded-panel border border-dashed border-ink-soft/50 p-6 text-ink-soft">
          Upload a product photo first. Then describe a scene and generate ads from it here.
        </p>
      )}
      <p aria-live="polite" className="sr-only">
        {making > 0 ? `Making ${making} ads` : ""}
      </p>
      {making > 0 && <RefreshWhilePending />}
      {jobs.map((job) => (
        <article key={job.id} className="space-y-3">
          <h3 className="max-w-prose font-semibold break-words">{job.scene}</h3>
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {job.ads.map((ad, index) => (
              <Ad key={ad.id} ad={ad} format={job.format} label={`Ad ${index + 1}: ${job.scene}`} />
            ))}
          </ul>
        </article>
      ))}
    </section>
  );
}

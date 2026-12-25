import type { Metadata } from "next";
import Link from "next/link";
import { Page, PageHeading } from "@/components/page";
import { buttonStyles } from "@/components/ui/button";
import { Gallery, PeopleFilter } from "@/features/gallery/gallery";
import { countPhotos, loadGallery } from "@/features/gallery/load";
import { requireWorkspace } from "@/server/auth/session";

export const metadata: Metadata = { title: "All photos" };

export default async function PhotosPage({ searchParams }: PageProps<"/photos">) {
  const ctx = await requireWorkspace();
  const { photos, total, people, by, older } = await loadGallery(ctx, await searchParams);

  return (
    <Page>
      <PageHeading title="All photos" note={total > 0 ? `${countPhotos(total)} from your chats` : undefined} />
      <PeopleFilter path="/photos" people={people} chosen={by} />
      {photos.length > 0 ? (
        <Gallery photos={photos} people={people} showChat />
      ) : (
        <div className="max-w-md space-y-5 text-lg">
          <p>Every photo from every chat you’re in is kept here. There are none yet.</p>
          <Link href="/chats" className={buttonStyles()}>
            Go to your chats
          </Link>
        </div>
      )}
      {older && (
        <Link href={`/photos?${older}`} className={buttonStyles("secondary", "mt-8")}>
          Older photos
        </Link>
      )}
    </Page>
  );
}

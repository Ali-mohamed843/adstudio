import Image from "next/image";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { People } from "@/lib/people";
import type { KeptPhoto } from "@/server/generation/versions";

type FilterProps = { path: string; people: People; chosen: string | undefined };

/** Whose photos to show. Links, so a filtered page can be shared and works with Back. */
export function PeopleFilter({ path, people, chosen }: FilterProps) {
  const all = Object.values(people);
  if (all.length < 2) return null;
  return (
    <nav aria-label="Whose photos" className="mb-6 flex flex-wrap gap-2">
      {[{ id: undefined, name: "Everyone" }, ...all].map(({ id, name }) => (
        <Link
          key={name + id}
          href={id ? `${path}?by=${id}` : path}
          scroll={false}
          aria-current={id === chosen ? "page" : undefined}
          className={buttonStyles("secondary", "aria-[current=page]:bg-ink aria-[current=page]:text-lamp")}
        >
          {name}
        </Link>
      ))}
    </nav>
  );
}

type GalleryProps = { photos: KeptPhoto[]; people: People; showChat?: boolean };

/** Photos in all shapes, packed into a wall. The first two are the big ones. */
export function Gallery({ photos, people, showChat }: GalleryProps) {
  return (
    <ul className="grid grid-flow-dense grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-3.5 xl:grid-cols-4">
      {photos.map((photo, index) => {
        const big = index < 2 && photos.length > 4;
        return (
          <li
            key={photo.id}
            className={cn("animate-rise", big && "col-span-2 row-span-2")}
            style={{ animationDelay: `${Math.min(index, 12) * 0.05}s` }}
          >
            <Link
              href={`/chats/${photo.projectId}/ads/${photo.id}/export`}
              className={cn(
                "group relative block aspect-square overflow-hidden rounded-photo bg-stage",
                big && "rounded-tr-sweep",
              )}
            >
              <Image
                src={big ? photo.large : photo.small}
                alt={photo.prompt}
                fill
                sizes="600px"
                unoptimized
                className="object-cover transition-transform duration-1000 ease-settle group-hover:scale-105"
              />
              <span className="absolute bottom-2.5 left-2.5 flex max-w-[calc(100%-1.25rem)] items-center gap-2 rounded-full bg-cream p-1 pr-3.5 text-sm font-semibold text-ink">
                <Avatar person={people[photo.userId]} className="size-7 text-xs" />
                <span className="truncate">{showChat ? photo.projectName : photo.prompt}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

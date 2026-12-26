"use client";

import { ArrowLeft, Images, Lightbulb, Settings2, UserPlus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AvatarStack } from "@/components/ui/avatar";
import { Button, buttonStyles } from "@/components/ui/button";
import { LAMP_IS_OPEN } from "@/config/lamp";
import { SettingsDialog } from "@/features/projects/settings-dialog";
import { cn } from "@/lib/cn";
import type { People } from "@/lib/people";
import type { Timeline } from "@/server/chat/timeline";
import type { KeptPhoto } from "@/server/generation/versions";
import type { ProductPhotoView } from "@/server/photos/photos";
import { Composer } from "./composer";
import { Conversation } from "./conversation";
import { FirstPhoto } from "./first-photo";
import { PhotoSheet } from "./photo-sheet";
import { photosById } from "./types";

type Props = {
  projectId: string;
  name: string;
  canArchive: boolean;
  me: string;
  people: People;
  memberIds: string[];
  timeline: Timeline;
  earlierHref: string;
  kept: { photos: KeptPhoto[]; total: number };
  productPhotos: ProductPhotoView[];
  credits: number;
  /** The day new images arrive. Null on the free plan, where none do. */
  renews: string | null;
};

export function ChatScreen(props: Props) {
  const { projectId, name, me, people, memberIds, timeline, kept, productPhotos, credits } = props;
  const { items, hasEarlier } = timeline;
  const photos = useMemo(() => photosById(items, kept.photos), [items, kept.photos]);

  const newest = kept.photos[0];
  const [seenId, setSeenId] = useState(newest?.id);
  const [selectedId, setSelectedId] = useState(newest?.id);
  const [changingId, setChangingId] = useState<string | null>(newest?.id ?? null);
  const [pane, setPane] = useState<"chat" | "photos">("chat");
  const [settings, setSettings] = useState(false);
  const [flashes, setFlashes] = useState(0);

  // A photo has just finished. Whoever asked for it sees it at once; nobody else loses their place.
  if (newest && newest.id !== seenId) {
    setSeenId(newest.id);
    setFlashes(flashes + 1);
    if (newest.userId === me || !selectedId) {
      setSelectedId(newest.id);
      setChangingId(newest.id);
    }
  }

  const shooting = items.some((item) => item.type === "shoot" && item.shots.some((shot) => shot.status === "PENDING"));
  const started = productPhotos.length > 0 || items.some((item) => item.type !== "event");
  const members = memberIds.map((id) => people[id]);

  function select(id: string) {
    setSelectedId(id);
    setChangingId(id);
  }

  return (
    <div
      data-room={shooting ? "dark" : "light"}
      className="flex h-dvh overflow-hidden bg-cream transition-colors duration-900 dark-room:bg-night dark-room:text-lamp"
    >
      <section aria-label="Chat" className={cn("min-w-0 flex-1 flex-col md:flex", pane === "chat" ? "flex" : "hidden")}>
        <header className="flex items-center gap-2.5 px-3 pt-3.5 pb-2.5 sm:px-6 sm:pt-4.5">
          <Link href="/chats" aria-label="All chats" className="grid size-11 shrink-0 place-items-center md:hidden">
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate display text-[1.3rem] leading-tight sm:text-[1.4375rem]">{name}</h1>
            <Link href={`/chats/${projectId}?people=1`} className="block truncate py-0.5 text-sm">
              {members.length === 1 && members[0].id === me ? "Only you so far" : members.map((person) => person.name).join(", ")}
            </Link>
          </div>
          <span className="hidden xl:inline-flex">
            <AvatarStack people={members} className="dark-room:border-night" />
          </span>
          <Link
            href={`/chats/${projectId}?people=1`}
            aria-label="Add people"
            className={buttonStyles("secondary", "size-11.5 px-0 xl:w-auto xl:px-4.5")}
          >
            <UserPlus className="size-5" aria-hidden />
            <span className="hidden xl:inline">Add people</span>
          </Link>
          {LAMP_IS_OPEN && productPhotos.length > 0 && (
            <Link
              href={`/chats/${projectId}/light`}
              aria-label="Phone lamp"
              className={buttonStyles("secondary", "size-11.5 px-0 sm:w-auto sm:px-4.5")}
            >
              <Lightbulb className="size-5" aria-hidden />
              <span className="hidden sm:inline">Phone lamp</span>
            </Link>
          )}
          <Button variant="secondary" aria-label="Chat settings" className="size-11.5 px-0" onClick={() => setSettings(true)}>
            <Settings2 className="size-5" aria-hidden />
          </Button>
          <button
            type="button"
            aria-label={`See the ${kept.total} kept photos`}
            onClick={() => setPane("photos")}
            className="flex min-h-11.5 items-center gap-1.5 rounded-full bg-lime-light px-3.5 font-bold text-ink md:hidden"
          >
            <Images className="size-4.5" aria-hidden />
            {kept.total}
          </button>
        </header>

        {started ? (
          // Reversed, so the newest message is in view without any scrolling code.
          <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto px-3.5 sm:px-7">
            <div>
              {hasEarlier && (
                <p className="pt-2 text-center">
                  <Link href={props.earlierHref} scroll={false} className="inline-grid min-h-11 place-items-center link">
                    Show earlier messages
                  </Link>
                </p>
              )}
              <Conversation
                projectId={projectId}
                items={items}
                people={people}
                me={me}
                selectedId={selectedId}
                onSelect={select}
              />
            </div>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <FirstPhoto projectId={projectId} />
          </div>
        )}

        <div className="px-3 pt-1 pb-3 sm:px-6 sm:pb-5">
          {credits === 0 && <NoImagesLeft renews={props.renews} />}
          <Composer
            projectId={projectId}
            productPhotos={productPhotos}
            credits={credits}
            changing={changingId ? photos.get(changingId) : undefined}
            onStopChanging={() => setChangingId(null)}
          />
        </div>
      </section>

      <aside
        aria-label="Photos in this chat"
        className={cn(
          "w-full shrink-0 overflow-y-auto bg-mist p-5 transition-colors duration-900 md:block md:w-72 lg:w-80 xl:w-93 dark-room:bg-stage",
          pane === "photos" ? "block" : "hidden",
        )}
      >
        <PhotoSheet
          projectId={projectId}
          photos={kept.photos}
          total={kept.total}
          selected={selectedId ? photos.get(selectedId) : undefined}
          productPhotos={productPhotos}
          people={people}
          onSelect={select}
          onBack={() => setPane("chat")}
        />
      </aside>

      {settings && (
        <SettingsDialog projectId={projectId} name={name} canArchive={props.canArchive} onClose={() => setSettings(false)} />
      )}
      {flashes > 0 && (
        <div key={flashes} aria-hidden className="motion-only pointer-events-none fixed inset-0 z-50 animate-flash bg-paper" />
      )}
    </div>
  );
}

function NoImagesLeft({ renews }: { renews: string | null }) {
  return (
    <div className="mb-3 flex animate-rise flex-wrap items-center gap-3.5 rounded-[1.375rem] bg-lime-light px-4.5 py-4 text-ink">
      <p className="flex-[1_1_15rem]">
        <span className="block text-lg font-semibold">No images left</span>
        You can still talk, download and add headlines. {renews ? `New images arrive on ${renews}.` : "Choose a plan to shoot more photos."}
      </p>
      <Link href="/plan" className={buttonStyles("dark")}>
        See plans
      </Link>
    </div>
  );
}

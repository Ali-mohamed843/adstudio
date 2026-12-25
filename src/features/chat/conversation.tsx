"use client";

import Image from "next/image";
import { useState, useTransition, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { LocalTime } from "@/components/ui/local-time";
import { AD_FORMATS } from "@/config/ads";
import { editAdAction, extendAdAction, generateAdsAction } from "@/features/generation/actions";
import { cn } from "@/lib/cn";
import { lightName } from "@/lib/light-name";
import type { People, Person } from "@/lib/people";
import type { TimelineItem } from "@/server/chat/timeline";

type Shoot = Extract<TimelineItem, { type: "shoot" }>;

type Props = {
  projectId: string;
  items: TimelineItem[];
  people: People;
  me: string;
  selectedId: string | undefined;
  onSelect: (photoId: string) => void;
};

export function Conversation({ items, ...rest }: Props) {
  return (
    <ol className="space-y-4.5 pt-3 pb-5">
      {items.map((item) => (
        <li key={item.id} className="animate-rise">
          <Item item={item} {...rest} />
        </li>
      ))}
    </ol>
  );
}

function Item({ item, ...rest }: Omit<Props, "items"> & { item: TimelineItem }) {
  const { people, me } = rest;
  const author = people[item.userId];
  if (item.type === "event") return <p className="text-center text-sm">{describeEvent(item, people)}</p>;

  const says = { author, mine: item.userId === me, at: item.createdAt };
  if (item.type === "text") return <Says {...says}>{item.text}</Says>;
  if (item.type === "upload") {
    return (
      <Says {...says} picture={{ url: item.url, alt: "A product photo", whole: true }}>
        Here’s the product
      </Says>
    );
  }
  return (
    <>
      <Says {...says} picture={item.source?.url ? { url: item.source.url, alt: "The photo to change" } : undefined}>
        {item.text}
        {item.light && <span className="mt-0.5 block text-sm">{lightName(item.light)}</span>}
      </Says>
      <Shots item={item} author={author} {...rest} />
    </>
  );
}

function describeEvent(item: Extract<TimelineItem, { type: "event" }>, people: People) {
  const who = people[item.userId].name;
  const whom = people[item.subjectUserId].name;
  if (item.userId === item.subjectUserId) return item.kind === "ADDED" ? `${who} started this chat` : `${who} left the chat`;
  return `${who} ${item.kind === "ADDED" ? "added" : "removed"} ${whom === "You" ? "you" : whom}`;
}

type SaysProps = {
  author: Person;
  mine: boolean;
  at: Date;
  picture?: { url: string; alt: string; whole?: boolean };
  children: ReactNode;
};

function Says({ author, mine, at, picture, children }: SaysProps) {
  return (
    <div className={cn("flex items-end gap-2.5", mine && "flex-row-reverse")}>
      <Avatar person={author} />
      <div className={cn("flex max-w-[78%] min-w-0 flex-col items-start", mine && "items-end")}>
        <p className="mb-1 flex gap-2 text-sm">
          <span className="font-semibold">{author.name}</span>
          <LocalTime at={at} />
        </p>
        {picture && (
          <Image
            src={picture.url}
            alt={picture.alt}
            width={92}
            height={92}
            unoptimized
            className={cn("mb-1.5 size-23 rounded-2xl object-cover", picture.whole && "bg-paper object-contain p-1")}
          />
        )}
        <p
          className={cn(
            "max-w-full rounded-[1.25rem] px-4.5 py-2.5 wrap-anywhere whitespace-pre-wrap transition-colors duration-700",
            mine ? "rounded-tr-md bg-ink text-lamp dark-room:bg-pine-light" : "rounded-tl-md bg-paper text-ink",
          )}
        >
          {children}
        </p>
      </div>
    </div>
  );
}

const COUNTS = ["No", "One", "Two", "Three", "Four"];

function describeShoot(item: Shoot, author: Person) {
  const count = (status: string) => item.shots.filter((shot) => shot.status === status).length;
  const name = author.name === "You" ? "you" : author.name;
  if (count("PENDING") > 0) return `Shooting now for ${name}`;
  const [ready, failed] = [count("READY"), count("FAILED")];
  const photos = `${COUNTS[ready]} ${ready === 1 ? "photo" : "photos"} for ${name}`;
  return failed > 0 ? `${photos}, ${COUNTS[failed].toLowerCase()} didn’t come out` : photos;
}

type ShotsProps = Omit<Props, "items"> & { item: Shoot; author: Person };

function Shots({ item, author, projectId, selectedId, onSelect }: ShotsProps) {
  const { width, height } = AD_FORMATS[item.format];
  return (
    <div className="mt-4.5 pl-0 sm:pl-11.5">
      <p aria-live="polite" className="mb-2 text-sm font-semibold">
        {describeShoot(item, author)}
      </p>
      <ul className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {item.shots.map((shot, index) => (
          <li
            key={shot.id}
            className={cn(
              "overflow-hidden rounded-[1.25rem] bg-stage text-lamp transition-shadow",
              shot.id === selectedId && "halo",
            )}
            style={{ aspectRatio: `${width} / ${height}` }}
          >
            {shot.url ? (
              <button
                type="button"
                aria-pressed={shot.id === selectedId}
                aria-label={`Photo ${index + 1}: ${item.text}`}
                onClick={() => onSelect(shot.id)}
                className="group block size-full animate-develop overflow-hidden"
                style={{ animationDelay: `${index * 0.18}s` }}
              >
                <Image
                  src={shot.url}
                  alt=""
                  width={width}
                  height={height}
                  unoptimized
                  className="size-full object-cover transition-transform duration-1000 ease-settle group-hover:scale-105"
                />
              </button>
            ) : shot.status === "PENDING" ? (
              <div
                aria-hidden
                className="h-full animate-scan border-t-3 border-lime bg-linear-to-b from-lime/50 to-transparent to-45%"
                style={{ animationDelay: `${index * 0.18}s` }}
              />
            ) : (
              <FailedShot item={item} shot={shot} projectId={projectId} />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function FailedShot({ item, shot, projectId }: { item: Shoot; shot: Shoot["shots"][number]; projectId: string }) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const canRetry = item.kind === "GENERATE" ? item.photoId !== null : item.source !== null;

  function retry() {
    // The failed photo's own id names the new request, so ten presses by ten people make one photo.
    const requestId = shot.id;
    const { text, light, format, source, photoId } = item;
    startTransition(async () => {
      try {
        const result = await (item.kind === "GENERATE"
          ? generateAdsAction({ requestId, projectId, photoId, scene: text, light, format, count: 1 })
          : item.kind === "EDIT"
            ? editAdAction({ requestId, versionId: source?.id, instruction: text })
            : extendAdAction({ requestId, versionId: source?.id, format }));
        setError(result.ok ? undefined : result.message);
      } catch {
        setError("We couldn’t confirm it. Press again; it won’t cost twice.");
      }
    });
  }

  return (
    <div className="flex h-full flex-col justify-end gap-2 overflow-y-auto p-3 text-sm leading-snug">
      <p>
        <span className="block font-semibold">Didn’t come out. Your image is back.</span>
        {error ?? shot.failure}
      </p>
      {shot.retried ? (
        <p className="font-semibold">Tried again below</p>
      ) : (
        canRetry && (
          <Button onClick={retry} disabled={pending} className="min-h-11 shrink-0 px-3 text-sm">
            {pending ? "Starting" : "Try again"}
          </Button>
        )
      )}
    </div>
  );
}

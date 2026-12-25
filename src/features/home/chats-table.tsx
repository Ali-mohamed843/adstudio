"use client";

import Link from "next/link";
import { TurnButtons, Turntable, type Stand } from "@/components/turntable/turntable";
import { useTurntable } from "@/components/turntable/use-turntable";
import { buttonStyles } from "@/components/ui/button";
import type { People } from "@/lib/people";
import type { ProjectPreview } from "@/server/projects/projects";
import { FrontCard } from "./front-card";

const NEW: Stand = { id: "new", name: "New chat", isNew: true, href: "/chats/new" };

type Props = { chats: ProjectPreview[]; people: People; isWaiting?: boolean };

/** The first screen: the newest chats on the table, beside a place for a new one. */
export function ChatsTable({ chats, people, isWaiting }: Props) {
  const stands = [NEW, ...chats.map(({ id, name, pictures }): Stand => ({ id, name, picture: pictures[0], href: `/chats/${id}` }))];
  // The newest chat is in front. Without any chats, that is the place for the first one.
  const table = useTurntable(stands.map((stand) => stand.id), Math.min(1, chats.length));
  const front = stands[table.front];
  const chat = chats[table.front - 1];

  return (
    <div className="absolute inset-0 h-dvh min-h-160 overflow-hidden">
      <h1 className="sr-only">Your chats</h1>
      <Turntable stands={stands} table={table} label="Chats, newest first" isWaiting={isWaiting} />
      {!isWaiting && (
        <>
          <FrontCard key={front.id} chat={chat} people={people} total={chats.length} />
          <div className="absolute bottom-23 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2.5 font-semibold whitespace-nowrap lg:bottom-5.5 lg:left-[67%] lg:gap-4">
            {stands.length > 1 ? (
              <TurnButtons table={table} before="Turn to the chat before" next="Turn to the next chat">
                <Link href={front.href!} className={buttonStyles("primary", "min-h-14.5 min-w-42 lg:hidden")}>
                  {chat ? "Open chat" : "New chat"}
                </Link>
                <span className="max-lg:hidden">Drag to turn the table</span>
              </TurnButtons>
            ) : (
              <Link href={front.href!} className={buttonStyles("primary", "min-h-14.5 lg:hidden")}>
                Start your first chat
              </Link>
            )}
          </div>
        </>
      )}
    </div>
  );
}

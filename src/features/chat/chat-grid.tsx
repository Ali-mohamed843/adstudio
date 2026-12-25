import Image from "next/image";
import Link from "next/link";
import { AvatarStack } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";
import type { People } from "@/lib/people";
import type { ProjectPreview } from "@/server/projects/projects";

const corners = ["rounded-bl-sweep", "", "rounded-tr-sweep"];
const placeholders = ["bg-sand", "bg-gold", "bg-person-2"];

export function ChatGrid({ chats, people }: { chats: ProjectPreview[]; people: People }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-x-6 gap-y-8.5">
      {chats.map((chat, index) => (
        <li key={chat.id} className="animate-rise" style={{ animationDelay: `${Math.min(index, 8) * 0.06}s` }}>
          <Link href={`/chats/${chat.id}`} className="group block">
            <span className={cn("grid aspect-3/2 grid-cols-[2fr_1fr] grid-rows-2 gap-1.5 overflow-hidden rounded-panel", corners[index % 3])}>
              {[0, 1, 2].map((place) => (
                <span key={place} className={cn("relative overflow-hidden", placeholders[place], place === 0 && "row-span-2")}>
                  {chat.pictures[place] && (
                    <Image
                      src={chat.pictures[place]}
                      alt=""
                      fill
                      sizes="400px"
                      unoptimized
                      className="object-cover transition-transform duration-1000 ease-settle group-hover:scale-105"
                    />
                  )}
                </span>
              ))}
            </span>
            <span className="mt-3.5 flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 display text-[1.3125rem] leading-tight wrap-anywhere">{chat.name}</span>
                <span className="mt-1 block truncate">
                  {chat.photoCount} {chat.photoCount === 1 ? "photo" : "photos"}
                  {chat.last && `, ${people[chat.last.userId].name}: ${chat.last.text}`}
                </span>
              </span>
              <AvatarStack people={chat.memberIds.map((id) => people[id])} className="size-8.5" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

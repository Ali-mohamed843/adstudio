"use client";

import { useOrganization, useUser } from "@clerk/nextjs";
import { Plus, Settings } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { isCurrent, NAV } from "./nav";

const row = "flex items-center gap-3 transition-colors hover:bg-pine aria-[current=page]:bg-lamp aria-[current=page]:text-ink";
const current = (yes: boolean) => (yes ? "page" : undefined);

export type RailChat = { id: string; name: string; last: string; thumbnail: string | null };

export function RailChats({ chats }: { chats: RailChat[] }) {
  const pathname = usePathname();
  return (
    <>
      <Link href="/chats/new" aria-current={current(pathname === "/chats/new")} className={buttonStyles("primary", "mb-3 shrink-0")}>
        <Plus className="size-5" aria-hidden />
        New chat
      </Link>
      <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto">
        {chats.map((chat) => (
          <li key={chat.id}>
            <Link
              href={`/chats/${chat.id}`}
              aria-current={current(pathname === `/chats/${chat.id}` || pathname.startsWith(`/chats/${chat.id}/`))}
              className={cn(row, "rounded-2xl p-1.5")}
            >
              {chat.thumbnail ? (
                <Image src={chat.thumbnail} alt="" width={48} height={48} unoptimized className="size-12 shrink-0 rounded-xl object-cover" />
              ) : (
                <span className="size-12 shrink-0 rounded-xl bg-pine-light" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{chat.name}</span>
                <span className="block truncate text-sm">{chat.last}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export function RailNav() {
  const pathname = usePathname();
  return (
    <ul className="shrink-0">
      {NAV.map(({ href, label, icon: Icon }) => (
        <li key={href}>
          <Link
            href={href}
            aria-current={current(isCurrent(href, pathname))}
            className={cn(row, "min-h-11 rounded-xl px-3 font-semibold")}
          >
            <Icon className="size-5" aria-hidden />
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function RailAccount() {
  const pathname = usePathname();
  const { user } = useUser();
  const { organization } = useOrganization();
  return (
    <Link href="/account" aria-current={current(pathname.startsWith("/account"))} className={cn(row, "min-h-15 shrink-0 rounded-2xl p-1.5")}>
      <Avatar person={{ id: user?.id ?? "", name: "You", badge: user?.firstName ?? user?.primaryEmailAddress?.emailAddress }} className="size-10" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{user?.fullName || "Your account"}</span>
        <span className="block truncate text-sm">{organization?.name ?? " "}</span>
      </span>
      <Settings className="size-5" aria-hidden />
    </Link>
  );
}

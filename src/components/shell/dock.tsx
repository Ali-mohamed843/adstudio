"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isCurrent, NAV } from "./nav";

/** Replaces the rail on phones. Inside a chat it makes room for the message box. */
export function Dock() {
  const pathname = usePathname();
  if (pathname.startsWith("/chats/") && pathname !== "/chats/new") return null;
  const [chats, photos, team, plan] = NAV;
  const items = [chats, photos, { href: "/chats/new", label: "New chat", icon: Plus }, team, plan];
  return (
    <nav
      aria-label="Main"
      className="fixed bottom-3.5 left-1/2 z-20 flex -translate-x-1/2 gap-1 rounded-full bg-night p-1.5 text-lamp md:hidden"
    >
      {items.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-label={label}
          aria-current={isCurrent(href, pathname) ? "page" : undefined}
          className="grid h-12.5 w-14.5 place-items-center rounded-full transition-colors aria-[current=page]:bg-tang aria-[current=page]:text-night"
        >
          <Icon className="size-5.5" aria-hidden />
        </Link>
      ))}
    </nav>
  );
}

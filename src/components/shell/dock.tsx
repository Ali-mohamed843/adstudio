"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { isCurrent, NAV } from "./nav";

/** The menu under every page. An open chat has the rail instead, and needs the room for its message box. */
export function Dock() {
  const pathname = usePathname();
  const items = [{ href: "/chats/new", label: "New chat", icon: Plus }, ...NAV];
  return (
    <nav
      aria-label="Main"
      className="fixed bottom-3.5 left-1/2 z-20 flex -translate-x-1/2 gap-1 rounded-full bg-ink p-1.5 text-lamp lg:bottom-4.5 lg:left-14 lg:translate-x-0"
    >
      {items.map(({ href, label, icon: Icon }, index) => (
        <Link
          key={href}
          href={href}
          aria-label={label}
          aria-current={isCurrent(href, pathname) ? "page" : undefined}
          className={cn(
            "flex h-13 min-w-14.5 items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-colors xl:px-4.5",
            index === 0 ? "bg-lime text-night hover:bg-lime-light" : "hover:bg-pine-light aria-[current=page]:bg-pine-light",
          )}
        >
          <Icon className="size-5.5" aria-hidden />
          <span className="max-xl:hidden">{label}</span>
        </Link>
      ))}
    </nav>
  );
}

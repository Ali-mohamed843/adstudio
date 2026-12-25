import { CreditCard, Images, MessageSquare, Users } from "lucide-react";

/** The four places that are always one press away, in the dock and in an open chat's rail. */
export const NAV = [
  { href: "/chats", label: "Chats", icon: MessageSquare },
  { href: "/photos", label: "Photos", icon: Images },
  { href: "/workspace", label: "Team", icon: Users },
  { href: "/plan", label: "Plan", icon: CreditCard },
] as const;

/** Below "/chats" only the full list counts: a new chat and an open one have their own link. */
export const isCurrent = (href: string, pathname: string) =>
  pathname === href || (href === "/chats" ? pathname === "/chats/all" : pathname.startsWith(`${href}/`));

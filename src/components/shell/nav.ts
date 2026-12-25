import { CreditCard, Images, MessageSquare, Users } from "lucide-react";

/** The four places that are always one press away, in the rail and in the dock on phones. */
export const NAV = [
  { href: "/chats", label: "All chats", icon: MessageSquare },
  { href: "/photos", label: "All photos", icon: Images },
  { href: "/workspace", label: "Team", icon: Users },
  { href: "/plan", label: "Plan and images", icon: CreditCard },
] as const;

/** "/chats" is only the list itself: one open chat has its own row in the rail. */
export const isCurrent = (href: string, pathname: string) =>
  pathname === href || (href !== "/chats" && pathname.startsWith(`${href}/`));

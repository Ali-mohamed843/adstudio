import Link from "next/link";
import { cn } from "@/lib/cn";

export function Wordmark({ href, className }: { href: "/" | "/chats"; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex min-h-11 items-center display text-[1.375rem]", className)}>
      Ad Studio
    </Link>
  );
}

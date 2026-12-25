"use client";

import { useOrganization, useUser } from "@clerk/nextjs";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";

export function AccountLink() {
  const { user } = useUser();
  const { organization } = useOrganization();
  return (
    <Link href="/account" className="flex min-h-11 items-center gap-2.5 rounded-full py-1 pr-1 pl-3 transition-colors hover:bg-ink/8">
      <span className="max-w-40 truncate font-semibold max-sm:sr-only">{organization?.name ?? "Your account"}</span>
      <Avatar person={{ id: user?.id ?? "", name: "Your account", badge: user?.firstName ?? user?.primaryEmailAddress?.emailAddress }} />
    </Link>
  );
}

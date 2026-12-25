"use client";

import { OrganizationSwitcher, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/wordmark";

export function AppHeader({ credits }: { credits: ReactNode }) {
  return (
    <header className="border-b border-edge bg-paper">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2 sm:px-6">
        <Wordmark href="/dashboard" />
        <nav className="flex gap-1 text-sm font-medium">
          <Link href="/dashboard" className="inline-flex min-h-11 items-center rounded-control px-3 hover:bg-floor">
            Projects
          </Link>
          <Link href="/workspace" className="inline-flex min-h-11 items-center rounded-control px-3 hover:bg-floor">
            Team
          </Link>
          <Link href="/plan" className="inline-flex min-h-11 items-center rounded-control px-3 hover:bg-floor">
            Plan
          </Link>
        </nav>
        <div className="ml-auto flex min-h-11 items-center gap-3">
          {credits}
          {/* Leaves the current page on switch: an open project belongs to the previous workspace. */}
          <OrganizationSwitcher
            hidePersonal
            afterSelectOrganizationUrl="/dashboard"
            afterCreateOrganizationUrl="/dashboard"
            afterLeaveOrganizationUrl="/choose-workspace"
          />
          <UserButton />
        </div>
      </div>
    </header>
  );
}

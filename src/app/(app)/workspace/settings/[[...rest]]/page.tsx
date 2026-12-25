import { OrganizationProfile } from "@clerk/nextjs";
import type { Metadata } from "next";
import Link from "next/link";
import { profileAppearance } from "@/components/clerk-appearance";
import { Page, PageHeading } from "@/components/page";
import { buttonStyles } from "@/components/ui/button";
import { requireWorkspace } from "@/server/auth/session";

export const metadata: Metadata = { title: "Team settings" };

/** Name, logo, invoices, leaving. Clerk hides admin-only controls and enforces them itself. */
export default async function TeamSettingsPage() {
  await requireWorkspace();
  return (
    <Page>
      <PageHeading title="Team settings">
        <Link href="/workspace" className={buttonStyles("secondary")}>
          Back to the team
        </Link>
      </PageHeading>
      <OrganizationProfile
        path="/workspace/settings"
        routing="path"
        afterLeaveOrganizationUrl="/choose-workspace"
        appearance={profileAppearance}
      />
    </Page>
  );
}

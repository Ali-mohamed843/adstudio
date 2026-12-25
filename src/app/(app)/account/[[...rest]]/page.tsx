import { OrganizationSwitcher, SignOutButton, UserProfile } from "@clerk/nextjs";
import type { Metadata } from "next";
import { profileAppearance } from "@/components/clerk-appearance";
import { Page, PageHeading } from "@/components/page";
import { Button } from "@/components/ui/button";
import { requireWorkspace } from "@/server/auth/session";

export const metadata: Metadata = { title: "Your account" };

export default async function AccountPage() {
  await requireWorkspace();
  return (
    <Page>
      <PageHeading title="Your account">
        {/* Leaves the current page on switch: an open chat belongs to the previous team. */}
        <OrganizationSwitcher
          hidePersonal
          afterSelectOrganizationUrl="/chats"
          afterCreateOrganizationUrl="/chats"
          afterLeaveOrganizationUrl="/choose-workspace"
        />
        <SignOutButton redirectUrl="/">
          <Button variant="secondary">Sign out</Button>
        </SignOutButton>
      </PageHeading>
      <UserProfile path="/account" routing="path" appearance={profileAppearance} />
    </Page>
  );
}

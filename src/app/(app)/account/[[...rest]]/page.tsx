import { OrganizationSwitcher, UserProfile } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Page, PageHeading } from "@/components/page";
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
      </PageHeading>
      <UserProfile path="/account" routing="path" />
    </Page>
  );
}

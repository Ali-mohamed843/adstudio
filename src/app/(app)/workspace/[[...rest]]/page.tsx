import { OrganizationProfile } from "@clerk/nextjs";
import type { Metadata } from "next";
import { requireWorkspace } from "@/server/auth/session";

export const metadata: Metadata = { title: "Team" };

/** Members, invitations and roles. Clerk hides admin-only controls and enforces them itself. */
export default async function WorkspacePage() {
  await requireWorkspace();
  return <OrganizationProfile path="/workspace" routing="path" />;
}

import { OrganizationList } from "@clerk/nextjs";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Choose a workspace" };

/** Reached when a signed-in person has no workspace, for example after being removed from one. */
export default function ChooseWorkspacePage() {
  return (
    <OrganizationList
      hidePersonal
      afterSelectOrganizationUrl="/dashboard"
      afterCreateOrganizationUrl="/dashboard"
    />
  );
}

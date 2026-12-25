import { OrganizationList } from "@clerk/nextjs";
import type { Metadata } from "next";
import { authAppearance } from "@/components/clerk-appearance";
import { AuthScreen } from "@/features/auth/auth-screen";

export const metadata: Metadata = { title: "Choose a team" };

/** To start another team, or when a signed-in person has none, for example after being removed. */
export default function ChooseWorkspacePage() {
  return (
    <AuthScreen photo="sunrise" caption="Bring your crew.">
      {/* This one of Clerk's screens has a margin inside that the others don't. */}
      <div className="-mx-4">
        <OrganizationList
          hidePersonal
          appearance={authAppearance}
          afterSelectOrganizationUrl="/chats"
          afterCreateOrganizationUrl="/chats"
        />
      </div>
    </AuthScreen>
  );
}

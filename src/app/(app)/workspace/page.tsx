import type { Metadata } from "next";
import Link from "next/link";
import { Page, PageHeading } from "@/components/page";
import { buttonStyles } from "@/components/ui/button";
import { TeamList } from "@/features/team/team-list";
import { requireWorkspace } from "@/server/auth/session";
import { getTeam } from "@/server/team/team";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  const ctx = await requireWorkspace();
  const team = await getTeam(ctx);
  return (
    <Page>
      <PageHeading
        title="Your team"
        note={`${team.members.length + team.invites.length} of ${team.seats} places used`}
      >
        <Link href="/workspace/settings" className={buttonStyles("secondary")}>
          Team settings
        </Link>
      </PageHeading>
      <TeamList team={team} me={ctx.userId} isAdmin={ctx.isAdmin} />
    </Page>
  );
}

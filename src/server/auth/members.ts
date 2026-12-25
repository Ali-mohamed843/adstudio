import "server-only";
import { clerkClient, createClerkClient } from "@clerk/nextjs/server";
import { isClerkAPIResponseError } from "@clerk/nextjs/errors";
import { cacheLife } from "next/cache";
import { env } from "@/server/config/env";

/**
 * The only code that asks Clerk about people. Clerk owns accounts, team membership and
 * invitations; this app keeps user ids and nothing else about a person.
 */
const UNKNOWN = "A teammate";
const TEAM_LIMIT = 100;

type Named = { firstName: string | null; lastName: string | null; identifier: string };

const fullName = ({ firstName, lastName, identifier }: Named) =>
  [firstName, lastName].filter(Boolean).join(" ") || identifier || UNKNOWN;

/** Screens ask for the same names on every refresh, and names hardly ever change. */
async function readNames(ids: string[]): Promise<[string, string][]> {
  "use cache";
  cacheLife("minutes");
  // clerkClient() reads the request, which a cached function can't do.
  const clerk = createClerkClient({ secretKey: env.clerk().CLERK_SECRET_KEY });
  const { data } = await clerk.users.getUserList({ userId: ids, limit: 100 });
  return data.map((user) => [
    user.id,
    fullName({ ...user, identifier: user.username ?? user.primaryEmailAddress?.emailAddress.split("@")[0] ?? "" }),
  ]);
}

/** Display names for user ids. A name is decoration, so a failure here never breaks a page. */
export async function getMemberNames(userIds: string[]): Promise<(userId: string) => string> {
  const ids = [...new Set(userIds)].sort().slice(0, 100);
  if (ids.length === 0) return () => UNKNOWN;
  let names = new Map<string, string>();
  try {
    names = new Map(await readNames(ids));
  } catch {
    console.error("members.names_failed", { count: ids.length });
  }
  return (userId) => names.get(userId) ?? UNKNOWN;
}

export type TeamMember = { userId: string; name: string; email: string; isAdmin: boolean };

export async function listTeam(workspaceId: string): Promise<TeamMember[]> {
  const { data } = await (await clerkClient()).organizations.getOrganizationMembershipList({
    organizationId: workspaceId,
    orderBy: "+created_at",
    limit: TEAM_LIMIT,
  });
  return data.flatMap(({ publicUserData: user, role }) =>
    user
      ? [
          {
            userId: user.userId,
            name: fullName({ ...user, identifier: user.identifier.split("@")[0] }),
            email: user.identifier,
            isAdmin: role === "org:admin",
          },
        ]
      : [],
  );
}

export type TeamInvite = { id: string; email: string };

/** Invitations that were sent and not accepted yet. Each one holds a place on the team. */
export async function listTeamInvites(workspaceId: string): Promise<TeamInvite[]> {
  const { data } = await (await clerkClient()).organizations.getOrganizationInvitationList({
    organizationId: workspaceId,
    status: ["pending"],
    limit: TEAM_LIMIT,
  });
  return data.map(({ id, emailAddress }) => ({ id, email: emailAddress.toLowerCase() }));
}

/** Runs one change and says whether Clerk accepted it. */
async function attempt(event: string, change: () => Promise<unknown>): Promise<boolean> {
  try {
    await change();
    return true;
  } catch (cause) {
    const code = isClerkAPIResponseError(cause) ? cause.errors[0]?.code : (cause as Error).name;
    console.error(event, { code });
    return false;
  }
}

export async function setTeamRole(workspaceId: string, userId: string, isAdmin: boolean): Promise<boolean> {
  const { organizations } = await clerkClient();
  return attempt("members.role_failed", () =>
    organizations.updateOrganizationMembership({
      organizationId: workspaceId,
      userId,
      role: isAdmin ? "org:admin" : "org:member",
    }),
  );
}

export async function removeFromTeam(workspaceId: string, userId: string): Promise<boolean> {
  const { organizations } = await clerkClient();
  return attempt("members.remove_failed", () =>
    organizations.deleteOrganizationMembership({ organizationId: workspaceId, userId }),
  );
}

export async function revokeTeamInvite(workspaceId: string, invitationId: string, byUserId: string): Promise<boolean> {
  const { organizations } = await clerkClient();
  return attempt("members.revoke_failed", () =>
    organizations.revokeOrganizationInvitation({
      organizationId: workspaceId,
      invitationId,
      requestingUserId: byUserId,
    }),
  );
}

/** Asked at the moment someone is added, so a person who just left the team can't be. */
export async function isInTeam(workspaceId: string, userId: string): Promise<boolean> {
  const { data } = await (await clerkClient()).organizations.getOrganizationMembershipList({
    organizationId: workspaceId,
    userId: [userId],
    limit: 1,
  });
  return data.some((member) => member.publicUserData?.userId === userId);
}

/** Lower-case addresses this person has proved to own. */
export async function getVerifiedEmails(userId: string): Promise<string[]> {
  const user = await (await clerkClient()).users.getUser(userId);
  return user.emailAddresses
    .filter((email) => email.verification?.status === "verified")
    .map((email) => email.emailAddress.toLowerCase());
}

export type InviteOutcome = "sent" | "waiting" | "member" | "full" | "failed";

/** Asks Clerk to email an invitation. "waiting" means that address already has an open one. */
export async function inviteToTeam(input: {
  workspaceId: string;
  inviterUserId: string;
  email: string;
  redirectUrl: string;
}): Promise<InviteOutcome> {
  try {
    await (await clerkClient()).organizations.createOrganizationInvitation({
      organizationId: input.workspaceId,
      inviterUserId: input.inviterUserId,
      emailAddress: input.email,
      role: "org:member",
      redirectUrl: input.redirectUrl,
    });
    return "sent";
  } catch (cause) {
    const code = isClerkAPIResponseError(cause) ? (cause.errors[0]?.code ?? "") : "";
    if (code === "duplicate_record") return "waiting";
    if (code === "already_a_member_in_organization") return "member";
    if (code.includes("quota_exceeded") || code.includes("limit_exceeded")) return "full";
    console.error("members.invite_failed", { code: code || (cause as Error).name });
    return "failed";
  }
}

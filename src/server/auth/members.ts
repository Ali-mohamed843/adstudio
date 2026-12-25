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

export type TeamMember = { userId: string; name: string; isAdmin: boolean };

export async function listTeam(workspaceId: string): Promise<TeamMember[]> {
  const { data } = await (await clerkClient()).organizations.getOrganizationMembershipList({
    organizationId: workspaceId,
    orderBy: "+created_at",
    limit: TEAM_LIMIT,
  });
  return data.flatMap(({ publicUserData: user, role }) =>
    user ? [{ userId: user.userId, name: fullName(user), isAdmin: role === "org:admin" }] : [],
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

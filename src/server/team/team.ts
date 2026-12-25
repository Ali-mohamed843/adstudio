import "server-only";
import { PLANS } from "@/config/plans";
import {
  inviteToTeam,
  listTeam,
  listTeamInvites,
  removeFromTeam,
  revokeTeamInvite,
  setTeamRole,
  type TeamInvite,
  type TeamMember,
} from "@/server/auth/members";
import type { WorkspaceContext } from "@/server/auth/session";
import { getDb } from "@/server/db/client";

/** Decides who may change the team. Clerk stores it, and enforces the number of places. */
export type TeamResult = { ok: true } | { ok: false; message: string };
export type Team = { members: TeamMember[]; invites: TeamInvite[]; seats: number };

const refuse = (message: string): TeamResult => ({ ok: false, message });
const NOT_ADMIN = refuse("Only a team admin can do this.");
const NOT_CHANGED = refuse("That didn’t go through. Reload the page and try again.");

export async function getTeam(ctx: WorkspaceContext): Promise<Team> {
  const [members, invites, { plan }] = await Promise.all([
    listTeam(ctx.workspaceId),
    listTeamInvites(ctx.workspaceId),
    getDb().workspace.findUniqueOrThrow({ where: { id: ctx.workspaceId }, select: { plan: true } }),
  ]);
  return { members, invites, seats: PLANS[plan].seats };
}

/** Nobody changes their own role, so the person pressing the button always stays an admin. */
export async function changeRole(
  ctx: WorkspaceContext,
  input: { userId: string; isAdmin: boolean },
): Promise<TeamResult> {
  if (!ctx.isAdmin) return NOT_ADMIN;
  if (input.userId === ctx.userId) return refuse("Another admin has to change your role.");
  return (await setTeamRole(ctx.workspaceId, input.userId, input.isAdmin)) ? { ok: true } : NOT_CHANGED;
}

/** Their photos and messages stay. Coming back to the team also brings back their chats. */
export async function removeTeammate(ctx: WorkspaceContext, input: { userId: string }): Promise<TeamResult> {
  if (!ctx.isAdmin) return NOT_ADMIN;
  if (input.userId === ctx.userId) return refuse("Another admin has to remove you.");
  return (await removeFromTeam(ctx.workspaceId, input.userId)) ? { ok: true } : NOT_CHANGED;
}

export async function inviteTeammate(
  ctx: WorkspaceContext,
  input: { email: string; redirectUrl: string },
): Promise<TeamResult> {
  if (!ctx.isAdmin) return NOT_ADMIN;
  const outcome = await inviteToTeam({
    workspaceId: ctx.workspaceId,
    inviterUserId: ctx.userId,
    email: input.email.toLowerCase(),
    redirectUrl: input.redirectUrl,
  });
  if (outcome === "sent") return { ok: true };
  if (outcome === "waiting") return refuse("This person already has an invite. You can send it again from the list.");
  if (outcome === "member") return refuse("This person is already on the team.");
  if (outcome === "full") return refuse("All places on the team are taken. A bigger plan has more.");
  return refuse("The invite wasn’t sent. Check the address and try again.");
}

/** Also forgets the chats they were invited to, so those chats stop showing them. */
export async function cancelInvite(ctx: WorkspaceContext, input: { invitationId: string }): Promise<TeamResult> {
  if (!ctx.isAdmin) return NOT_ADMIN;
  const invite = await findInvite(ctx, input.invitationId);
  if (!invite || !(await revokeTeamInvite(ctx.workspaceId, invite.id, ctx.userId))) return NOT_CHANGED;
  await getDb().projectInvite.deleteMany({ where: { workspaceId: ctx.workspaceId, email: invite.email } });
  return { ok: true };
}

/** Clerk can't repeat an email, so the old link ends and a new one is sent. Chats are kept. */
export async function resendInvite(
  ctx: WorkspaceContext,
  input: { invitationId: string; redirectUrl: string },
): Promise<TeamResult> {
  if (!ctx.isAdmin) return NOT_ADMIN;
  const invite = await findInvite(ctx, input.invitationId);
  if (!invite || !(await revokeTeamInvite(ctx.workspaceId, invite.id, ctx.userId))) return NOT_CHANGED;
  return inviteTeammate(ctx, { email: invite.email, redirectUrl: input.redirectUrl });
}

async function findInvite(ctx: WorkspaceContext, id: string): Promise<TeamInvite | undefined> {
  return (await listTeamInvites(ctx.workspaceId)).find((invite) => invite.id === id);
}

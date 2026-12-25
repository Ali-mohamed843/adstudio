import "server-only";
import { cache } from "react";
import { PLANS } from "@/config/plans";
import type { Prisma } from "@/generated/prisma/client";
import { getVerifiedEmails, inviteToTeam, isInTeam, listTeam } from "@/server/auth/members";
import type { WorkspaceContext } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { canManage, getProject, openTo, touchProject } from "@/server/projects/projects";

/**
 * Owns who is in a chat. Everyone in a chat must be in the team, which Clerk decides, so
 * Clerk is asked before the transaction and never while a row is locked.
 */
export type ChatResult = { ok: true } | { ok: false; message: string };

const CHAT_GONE = "This chat no longer exists, or you’re not in it.";
const refuse = (message: string): ChatResult => ({ ok: false, message });

export type ChatPerson = {
  userId: string;
  name: string;
  role: "Admin" | "Member" | "No longer on the team";
  inChat: boolean;
};

/** The whole team, with who is in this chat, for the "Add people" window. */
export async function listPeople(ctx: WorkspaceContext, projectId: string): Promise<ChatPerson[]> {
  const [members, team] = await Promise.all([
    getDb().projectMember.findMany({
      where: { projectId, project: openTo(ctx) },
      orderBy: { createdAt: "asc" },
      select: { userId: true },
    }),
    listTeam(ctx.workspaceId),
  ]);
  const inChat = new Set(members.map((member) => member.userId));
  const known = new Set(team.map((person) => person.userId));
  return [
    ...team.map(({ userId, name, isAdmin }) => ({
      userId,
      name,
      role: isAdmin ? ("Admin" as const) : ("Member" as const),
      inChat: inChat.has(userId),
    })),
    ...members
      .filter((member) => !known.has(member.userId))
      .map(({ userId }) => ({ userId, name: "A former teammate", role: "No longer on the team" as const, inChat: true })),
  ];
}

export async function listMemberIds(ctx: WorkspaceContext, projectId: string): Promise<string[]> {
  const members = await getDb().projectMember.findMany({
    where: { projectId, project: openTo(ctx) },
    orderBy: { createdAt: "asc" },
    select: { userId: true },
  });
  return members.map((member) => member.userId);
}

/** The primary key decides, so adding the same person twice at once adds one row and one line in the chat. */
async function join(
  tx: Prisma.TransactionClient,
  input: { projectId: string; workspaceId: string; userId: string; addedByUserId: string },
): Promise<void> {
  const { projectId, workspaceId, userId, addedByUserId } = input;
  const { count } = await tx.projectMember.createMany({ data: [input], skipDuplicates: true });
  if (count === 0) return;
  await tx.chatMessage.create({
    data: { projectId, workspaceId, kind: "ADDED", userId: addedByUserId, subjectUserId: userId },
  });
  await touchProject(tx, projectId);
}

/** Anyone in the chat can bring in a teammate. */
export async function addMember(
  ctx: WorkspaceContext,
  input: { projectId: string; userId: string },
): Promise<ChatResult> {
  if (!(await getProject(ctx, input.projectId))) return refuse(CHAT_GONE);
  if (!(await isInTeam(ctx.workspaceId, input.userId))) return refuse("This person is no longer on the team.");
  await getDb().$transaction((tx) =>
    join(tx, { ...input, workspaceId: ctx.workspaceId, addedByUserId: ctx.userId }),
  );
  return { ok: true };
}

/**
 * People may leave. Whoever started the chat, and admins, may remove others. The chat row is
 * locked, so two people leaving at once can't leave a chat with nobody in it.
 */
export async function removeMember(
  ctx: WorkspaceContext,
  input: { projectId: string; userId: string },
): Promise<ChatResult> {
  const { projectId, userId } = input;
  const project = await getProject(ctx, projectId);
  if (!project) return refuse(CHAT_GONE);
  if (userId !== ctx.userId && !canManage(ctx, project)) {
    return refuse("Only an admin, or whoever started the chat, can remove people.");
  }
  return getDb().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Project" WHERE "id" = ${projectId}::uuid FOR UPDATE`;
    const members = await tx.projectMember.findMany({ where: { projectId }, select: { userId: true } });
    if (!members.some((member) => member.userId === userId)) return { ok: true };
    if (members.length === 1) return refuse("A chat needs at least one person. Archive it instead.");

    await tx.projectMember.delete({ where: { projectId_userId: { projectId, userId } } });
    await tx.chatMessage.create({
      data: { projectId, workspaceId: ctx.workspaceId, kind: "REMOVED", userId: ctx.userId, subjectUserId: userId },
    });
    await touchProject(tx, projectId);
    return { ok: true };
  });
}

/**
 * Invites someone to the team and remembers which chat they were invited from. The row is
 * written first: if the server stops after the email went out, the person still lands here.
 */
export async function inviteByEmail(
  ctx: WorkspaceContext,
  input: { projectId: string; email: string; redirectUrl: string },
): Promise<ChatResult> {
  // An invitation takes a paid place, so it stays with the people who manage the team.
  if (!ctx.isAdmin) return refuse("Ask a team admin to invite someone new.");
  if (!(await getProject(ctx, input.projectId))) return refuse(CHAT_GONE);

  const { projectId } = input;
  const email = input.email.toLowerCase();
  const db = getDb();
  const { count: isNew } = await db.projectInvite.createMany({
    data: [{ projectId, email, workspaceId: ctx.workspaceId, invitedByUserId: ctx.userId }],
    skipDuplicates: true,
  });
  const outcome = await inviteToTeam({
    workspaceId: ctx.workspaceId,
    inviterUserId: ctx.userId,
    email,
    redirectUrl: input.redirectUrl,
  });
  // With an earlier invitation still open, that same link now also brings them to this chat.
  if (outcome === "sent" || outcome === "waiting") return { ok: true };

  if (isNew) await db.projectInvite.deleteMany({ where: { projectId, email } });
  if (outcome === "member") return refuse("This person is already on the team. Add them from the list.");
  if (outcome === "full") return refuse("All places on the team are taken. A bigger plan has more.");
  return refuse("The invite wasn’t sent. Check the address and try again.");
}

/** How many of the plan's places are used, and which addresses still have to accept. */
export async function getInvites(
  ctx: WorkspaceContext,
  projectId: string,
): Promise<{ emails: string[]; seats: number }> {
  const db = getDb();
  const [invites, { plan }] = await Promise.all([
    db.projectInvite.findMany({
      where: { projectId, project: openTo(ctx) },
      orderBy: { createdAt: "asc" },
      select: { email: true },
    }),
    db.workspace.findUniqueOrThrow({ where: { id: ctx.workspaceId }, select: { plan: true } }),
  ]);
  return { emails: invites.map((invite) => invite.email), seats: PLANS[plan].seats };
}

/**
 * Puts someone who accepted an invitation into the chats they were invited to. Only a
 * verified address counts. Usually there are no open invites and Clerk is not asked.
 * `cache` lets the menu and the page both wait for one run before they list the chats.
 */
export const acceptInvites = cache(async (ctx: WorkspaceContext): Promise<void> => {
  const db = getDb();
  const { workspaceId, userId } = ctx;
  if (!(await db.projectInvite.findFirst({ where: { workspaceId }, select: { projectId: true } }))) return;

  let emails: string[];
  try {
    emails = await getVerifiedEmails(userId);
  } catch {
    console.error("members.emails_failed", { workspaceId });
    return; // The next visit tries again.
  }
  const mine = await db.projectInvite.findMany({ where: { workspaceId, email: { in: emails } } });
  for (const { projectId, email, invitedByUserId } of mine) {
    await db.$transaction(async (tx) => {
      // Deleting the row is the claim: of two visits at once, one adds the person.
      const { count } = await tx.projectInvite.deleteMany({ where: { projectId, email } });
      if (count === 1) await join(tx, { projectId, workspaceId, userId, addedByUserId: invitedByUserId });
    });
  }
});

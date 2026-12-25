import "server-only";
import { NEW_CHAT_NAME } from "@/config/chat";
import type { Prisma } from "@/generated/prisma/client";
import type { WorkspaceContext } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { imageUrl } from "@/server/storage/images";

/**
 * Owns chats: their names, their list and who may open them. A project is what people see
 * as a chat. Its members and messages belong to src/server/chat.
 */
const PAGE_SIZE = 24;
const PREVIEW_WIDTH = 640;

type Db = Prisma.TransactionClient;

/**
 * The one rule for access, used by every query that reads or changes anything in a chat:
 * its members, and the admins of the workspace. Everyone else gets the same answer as for
 * a chat that doesn't exist.
 */
export function openTo(ctx: WorkspaceContext) {
  return {
    workspaceId: ctx.workspaceId,
    archivedAt: null,
    ...(!ctx.isAdmin && { members: { some: { userId: ctx.userId } } }),
  } satisfies Prisma.ProjectWhereInput;
}

const summary = { id: true, name: true, createdAt: true, createdByUserId: true } as const;

export type ProjectSummary = {
  id: string;
  name: string;
  createdAt: Date;
  createdByUserId: string;
};

export type ProjectPreview = ProjectSummary & {
  updatedAt: Date;
  memberIds: string[];
  photoCount: number;
  /** Whether there is a product photo to shoot with. */
  hasProduct: boolean;
  /** The newest three photos. A chat without any shows its product photo. */
  pictures: string[];
  /** The newest thing anyone said or asked for. Null in a chat that has only just started. */
  last: { userId: string; text: string } | null;
};

export type ProjectPage = { projects: ProjectPreview[]; nextCursor: string | null };

const newest = { orderBy: { id: "desc" }, take: 1 } as const;

/** The chats this person can open, the most recently active first. */
export async function listProjects(ctx: WorkspaceContext, cursor?: string): Promise<ProjectPage> {
  const rows = await getDb().project.findMany({
    where: openTo(ctx),
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    // One extra row tells us whether another page exists without a count query.
    take: PAGE_SIZE + 1,
    ...(cursor && {
      cursor: { id_workspaceId: { id: cursor, workspaceId: ctx.workspaceId } },
      skip: 1,
    }),
    select: {
      ...summary,
      updatedAt: true,
      members: { select: { userId: true }, orderBy: { createdAt: "asc" } },
      messages: { ...newest, where: { kind: "TEXT" }, select: { id: true, userId: true, body: true } },
      jobs: { ...newest, select: { id: true, createdByUserId: true, prompt: true } },
      versions: { ...newest, take: 3, where: { status: "READY" }, select: { publicId: true, version: true } },
      photos: { ...newest, select: { publicId: true, version: true } },
      _count: { select: { versions: { where: { status: "READY" } } } },
    },
  });

  const projects = rows.slice(0, PAGE_SIZE).map((row): ProjectPreview => {
    const { members, messages, jobs, versions, photos, _count, ...project } = row;
    const said = messages[0] && { id: messages[0].id, userId: messages[0].userId, text: messages[0].body };
    const asked = jobs[0] && { id: jobs[0].id, userId: jobs[0].createdByUserId, text: jobs[0].prompt };
    const last = said && asked ? (said.id > asked.id ? said : asked) : (said ?? asked);
    return {
      ...project,
      memberIds: members.map((member) => member.userId),
      photoCount: _count.versions,
      hasProduct: photos.length > 0,
      pictures: (versions.length > 0 ? versions : photos).flatMap(({ publicId, version }) =>
        publicId && version ? [imageUrl({ publicId, version }, PREVIEW_WIDTH)] : [],
      ),
      last: last ? { userId: last.userId, text: last.text } : null,
    };
  });
  return { projects, nextCursor: rows.length > PAGE_SIZE ? projects[PAGE_SIZE - 1].id : null };
}

export async function getProject(ctx: WorkspaceContext, projectId: string): Promise<ProjectSummary | null> {
  return getDb().project.findFirst({ where: { ...openTo(ctx), id: projectId }, select: summary });
}

/**
 * Safe to repeat. The unique (workspaceId, requestId) index decides the winner, so a
 * double click or a retried request returns the first project instead of adding another.
 */
export async function createProject(
  ctx: WorkspaceContext,
  input: { name?: string; requestId: string },
): Promise<{ id: string }> {
  const { workspaceId, userId } = ctx;
  const key = { workspaceId, requestId: input.requestId };

  return getDb().$transaction(async (tx) => {
    const { count } = await tx.project.createMany({
      data: [{ ...key, name: input.name ?? NEW_CHAT_NAME, createdByUserId: userId }],
      skipDuplicates: true,
    });
    const project = await tx.project.findUniqueOrThrow({
      where: { workspaceId_requestId: key },
      select: { id: true },
    });
    if (count === 1) {
      const place = { projectId: project.id, workspaceId, userId };
      await tx.projectMember.create({ data: { ...place, addedByUserId: userId } });
      // Adding yourself to a new chat reads as "started this chat".
      await tx.chatMessage.create({ data: { ...place, kind: "ADDED", subjectUserId: userId } });
    }
    return project;
  });
}

/** The first words of a text, cut between words, short enough for the chat list. */
export function shortName(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  if (line.length <= 40) return line;
  const cut = line.slice(0, 40);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 15 ? cut.lastIndexOf(" ") : 40)}…`;
}

/**
 * Records that something happened: the chat moves to the top of the list and open screens
 * learn that there is news. The first words also name a chat nobody has named yet.
 */
export async function touchProject(db: Db, projectId: string, words?: string): Promise<void> {
  await db.project.updateMany({ where: { id: projectId }, data: { updatedAt: new Date() } });
  if (!words) return;
  await db.project.updateMany({
    where: { id: projectId, name: NEW_CHAT_NAME },
    data: { name: shortName(words) },
  });
}

/**
 * A short text that differs when there is something new to show: anything in any of this
 * person's chats, or a photo that finished in the open one. Null when that chat is closed
 * to them. It costs two small queries, so open screens can ask often.
 */
export async function getPulse(ctx: WorkspaceContext, projectId?: string): Promise<string | null> {
  const db = getDb();
  const [activity, open] = await Promise.all([
    db.project.aggregate({ where: openTo(ctx), _max: { updatedAt: true }, _count: true }),
    projectId
      ? db.project.findFirst({
          where: { ...openTo(ctx), id: projectId },
          select: { _count: { select: { versions: { where: { status: { not: "PENDING" } } } } } },
        })
      : { _count: { versions: 0 } },
  ]);
  if (!open) return null;
  return [activity._max.updatedAt?.getTime() ?? 0, activity._count, open._count.versions].join("-");
}

/** Anyone in the chat may rename it. The last write wins, which is what people expect of a title. */
export async function renameProject(
  ctx: WorkspaceContext,
  input: { projectId: string; name: string },
): Promise<boolean> {
  const { count } = await getDb().project.updateMany({
    where: { ...openTo(ctx), id: input.projectId },
    data: { name: input.name },
  });
  return count === 1;
}

/** Whoever started a chat, and admins, may archive it and remove people from it. */
export function canManage(ctx: WorkspaceContext, project: { createdByUserId: string }): boolean {
  return ctx.isAdmin || project.createdByUserId === ctx.userId;
}

/** The permission is part of the WHERE clause, so no gap exists between checking and writing. */
export async function archiveProject(ctx: WorkspaceContext, projectId: string): Promise<boolean> {
  const { count } = await getDb().project.updateMany({
    where: {
      ...openTo(ctx),
      id: projectId,
      ...(!ctx.isAdmin && { createdByUserId: ctx.userId }),
    },
    data: { archivedAt: new Date() },
  });
  return count === 1;
}

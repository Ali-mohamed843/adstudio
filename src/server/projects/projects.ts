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

type Picture = { publicId: string | null; version: string | null };
type Details = {
  id: string;
  messageId: string | null;
  messageBy: string | null;
  messageText: string | null;
  jobId: string | null;
  jobBy: string | null;
  jobText: string | null;
  product: Picture | null;
  photos: Picture[] | null;
  photoCount: number;
};

/**
 * The newest message, request and photos of each chat. Prisma reads a chat's whole history
 * for "the newest one of each", so this is SQL: every LATERAL part stops at its first rows.
 * The caller has already checked who may open these chats.
 */
async function readDetails(projectIds: string[]): Promise<Map<string, Details>> {
  if (projectIds.length === 0) return new Map();
  const rows = await getDb().$queryRaw<Details[]>`
    SELECT p."id",
      m."id" AS "messageId", m."userId" AS "messageBy", m."body" AS "messageText",
      j."id" AS "jobId", j."createdByUserId" AS "jobBy", j."prompt" AS "jobText",
      f."picture" AS "product", v."pictures" AS "photos", c."count" AS "photoCount"
    FROM unnest(${projectIds}::uuid[]) AS p("id")
    LEFT JOIN LATERAL (
      SELECT "id", "userId", "body" FROM "ChatMessage"
      WHERE "projectId" = p."id" AND "kind" = 'TEXT' ORDER BY "id" DESC LIMIT 1
    ) m ON true
    LEFT JOIN LATERAL (
      SELECT "id", "createdByUserId", "prompt" FROM "GenerationJob"
      WHERE "projectId" = p."id" ORDER BY "id" DESC LIMIT 1
    ) j ON true
    LEFT JOIN LATERAL (
      SELECT json_build_object('publicId', "publicId", 'version', "version") AS "picture" FROM "ProductPhoto"
      WHERE "projectId" = p."id" ORDER BY "id" DESC LIMIT 1
    ) f ON true
    LEFT JOIN LATERAL (
      SELECT json_agg(json_build_object('publicId', n."publicId", 'version', n."version") ORDER BY n."id" DESC) AS "pictures"
      FROM (
        SELECT "id", "publicId", "version" FROM "AdVersion"
        WHERE "projectId" = p."id" AND "status" = 'READY' ORDER BY "id" DESC LIMIT 3
      ) n
    ) v ON true
    LEFT JOIN LATERAL (
      SELECT count(*)::int AS "count" FROM "AdVersion" WHERE "projectId" = p."id" AND "status" = 'READY'
    ) c ON true`;
  return new Map(rows.map((row) => [row.id, row]));
}

/** The newest thing anyone said or asked for. Ids are UUIDv7, so the larger one is newer. */
function lastWords(row: Details): ProjectPreview["last"] {
  const said = row.messageId && { id: row.messageId, userId: row.messageBy!, text: row.messageText! };
  const asked = row.jobId && { id: row.jobId, userId: row.jobBy!, text: row.jobText! };
  const last = said && asked ? (said.id > asked.id ? said : asked) : said || asked;
  return last ? { userId: last.userId, text: last.text } : null;
}

/** The chats this person can open, the most recently active first. */
export async function listProjects(ctx: WorkspaceContext, cursor?: string, take = PAGE_SIZE): Promise<ProjectPage> {
  const rows = await getDb().project.findMany({
    where: openTo(ctx),
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    // One extra row tells us whether another page exists without a count query.
    take: take + 1,
    ...(cursor && {
      cursor: { id_workspaceId: { id: cursor, workspaceId: ctx.workspaceId } },
      skip: 1,
    }),
    select: {
      ...summary,
      updatedAt: true,
      members: { select: { userId: true }, orderBy: { createdAt: "asc" } },
    },
  });
  const shown = rows.slice(0, take);
  const details = await readDetails(shown.map((row) => row.id));

  const projects = shown.map(({ members, ...project }): ProjectPreview => {
    const row = details.get(project.id)!; // One row per id that was asked for.
    const pictures = row.photos ?? (row.product ? [row.product] : []);
    return {
      ...project,
      memberIds: members.map((member) => member.userId),
      photoCount: row.photoCount,
      hasProduct: row.product !== null,
      pictures: pictures.flatMap(({ publicId, version }) =>
        publicId && version ? [imageUrl({ publicId, version }, PREVIEW_WIDTH)] : [],
      ),
      last: lastWords(row),
    };
  });
  return { projects, nextCursor: rows.length > take ? projects[take - 1].id : null };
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
 * A short text that differs when there is something new to show. With a chat: anything in
 * that chat, or a photo of it that finished. Null when the chat is closed to this person.
 * Without one: anything in any of their chats. Both are small reads, so screens can ask often.
 */
export async function getPulse(ctx: WorkspaceContext, projectId?: string): Promise<string | null> {
  const db = getDb();
  if (!projectId) {
    const { _max, _count } = await db.project.aggregate({ where: openTo(ctx), _max: { updatedAt: true }, _count: true });
    return `${_max.updatedAt?.getTime() ?? 0}-${_count}`;
  }
  // Asking for photos moves updatedAt. Finishing one doesn't, but leaves one fewer unfinished.
  const chat = await db.project.findFirst({
    where: { ...openTo(ctx), id: projectId },
    select: { updatedAt: true, _count: { select: { versions: { where: { status: "PENDING" } } } } },
  });
  return chat && `${chat.updatedAt.getTime()}-${chat._count.versions}`;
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

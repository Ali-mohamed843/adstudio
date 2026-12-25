import "server-only";
import type { WorkspaceContext } from "@/server/auth/session";
import { getDb } from "@/server/db/client";

/**
 * Owns every read and write of projects. Each query filters by the caller's workspace,
 * so another workspace's project looks exactly like one that does not exist.
 */
const PAGE_SIZE = 24;

const summary = { id: true, name: true, createdAt: true, createdByUserId: true } as const;

export type ProjectSummary = {
  id: string;
  name: string;
  createdAt: Date;
  createdByUserId: string;
};

export type ProjectPage = { projects: ProjectSummary[]; nextCursor: string | null };

export async function listProjects(ctx: WorkspaceContext, cursor?: string): Promise<ProjectPage> {
  const rows = await getDb().project.findMany({
    where: { workspaceId: ctx.workspaceId, archivedAt: null },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    // One extra row tells us whether another page exists without a count query.
    take: PAGE_SIZE + 1,
    ...(cursor && {
      cursor: { id_workspaceId: { id: cursor, workspaceId: ctx.workspaceId } },
      skip: 1,
    }),
    select: summary,
  });

  const projects = rows.slice(0, PAGE_SIZE);
  return { projects, nextCursor: rows.length > PAGE_SIZE ? projects[PAGE_SIZE - 1].id : null };
}

export async function getProject(
  ctx: WorkspaceContext,
  projectId: string,
): Promise<ProjectSummary | null> {
  return getDb().project.findFirst({
    where: { id: projectId, workspaceId: ctx.workspaceId, archivedAt: null },
    select: summary,
  });
}

/**
 * Safe to repeat. The unique (workspaceId, requestId) index decides the winner, so a
 * double click or a retried request returns the first project instead of adding another.
 */
export async function createProject(
  ctx: WorkspaceContext,
  input: { name: string; requestId: string },
): Promise<{ id: string }> {
  const db = getDb();
  const key = { workspaceId: ctx.workspaceId, requestId: input.requestId };

  await db.project.createMany({
    data: [{ ...key, name: input.name, createdByUserId: ctx.userId }],
    skipDuplicates: true,
  });
  return db.project.findUniqueOrThrow({
    where: { workspaceId_requestId: key },
    select: { id: true },
  });
}

/** Any member may rename. The last write wins, which is what people expect of a title. */
export async function renameProject(
  ctx: WorkspaceContext,
  input: { projectId: string; name: string },
): Promise<boolean> {
  const { count } = await getDb().project.updateMany({
    where: { id: input.projectId, workspaceId: ctx.workspaceId, archivedAt: null },
    data: { name: input.name },
  });
  return count === 1;
}

export function canArchive(ctx: WorkspaceContext, project: { createdByUserId: string }): boolean {
  return ctx.isAdmin || project.createdByUserId === ctx.userId;
}

/** The permission is part of the WHERE clause, so no gap exists between checking and writing. */
export async function archiveProject(ctx: WorkspaceContext, projectId: string): Promise<boolean> {
  const { count } = await getDb().project.updateMany({
    where: {
      id: projectId,
      workspaceId: ctx.workspaceId,
      archivedAt: null,
      ...(!ctx.isAdmin && { createdByUserId: ctx.userId }),
    },
    data: { archivedAt: new Date() },
  });
  return count === 1;
}

import "server-only";
import type { AdFormatId } from "@/config/ads";
import type { WorkspaceContext } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { imageUrl } from "@/server/storage/images";
import { failStuckJobs } from "./jobs";

/** Reads finished and unfinished ads for the screens. Writing them belongs to jobs.ts. */
const PREVIEW_WIDTH = 1000;
const STUDIO_WIDTH = 1600;
const JOBS_SHOWN = 30;
const HISTORY_SHOWN = 500;

export type AdView = {
  id: string;
  status: "PENDING" | "READY" | "FAILED";
  failure: string | null;
  url: string | null;
};

export type JobView = { id: string; scene: string; format: AdFormatId; createdAt: Date; ads: AdView[] };

type Row = AdView & { publicId: string | null; version: string | null };

const toView = ({ id, status, failure, publicId, version }: Omit<Row, "url">, width: number): AdView => ({
  id,
  status,
  failure,
  url: publicId && version ? imageUrl({ publicId, version }, width) : null,
});

/** The first ads of a project, newest request first. Edits live in the studio. */
export async function listJobs(ctx: WorkspaceContext, projectId: string): Promise<JobView[]> {
  await failStuckJobs(ctx.workspaceId);
  const jobs = await getDb().generationJob.findMany({
    where: { projectId, workspaceId: ctx.workspaceId, kind: "GENERATE" },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: JOBS_SHOWN,
    include: { versions: { orderBy: { index: "asc" } } },
  });
  return jobs.map((job) => ({
    id: job.id,
    scene: job.prompt,
    format: job.format,
    createdAt: job.createdAt,
    ads: job.versions.map((version) => toView(version, PREVIEW_WIDTH)),
  }));
}

export type VersionView = AdView & {
  /** 1 is the original. Numbers follow the order in which versions were made. */
  number: number;
  parentId: string | null;
  /** The scene for the original, the instruction for an edit. */
  message: string;
  format: AdFormatId;
  authorId: string;
  createdAt: Date;
};

export type Studio = {
  selected: VersionView;
  /** From the original to the selected version: the conversation that led here. */
  path: VersionView[];
  versions: VersionView[];
};

/** Everything the studio shows around one version, or null when it isn't in this workspace. */
export async function getStudio(
  ctx: WorkspaceContext,
  input: { projectId: string; versionId: string },
): Promise<Studio | null> {
  await failStuckJobs(ctx.workspaceId);
  const db = getDb();
  const scope = { workspaceId: ctx.workspaceId, projectId: input.projectId, project: { archivedAt: null } };
  const target = await db.adVersion.findFirst({
    where: { id: input.versionId, ...scope },
    select: { id: true, job: { select: { rootId: true } } },
  });
  if (!target) return null;

  const rootId = target.job.rootId ?? target.id;
  const rows = await db.adVersion.findMany({
    where: { ...scope, OR: [{ id: rootId }, { job: { rootId } }] },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: HISTORY_SHOWN,
    include: { job: true },
  });
  const versions = rows.map(
    (row, index): VersionView => ({
      ...toView(row, STUDIO_WIDTH),
      number: index + 1,
      parentId: row.job.sourceId,
      message: row.job.prompt,
      format: row.job.format,
      authorId: row.job.createdByUserId,
      createdAt: row.createdAt,
    }),
  );

  const byId = new Map(versions.map((version) => [version.id, version]));
  const selected = byId.get(input.versionId);
  if (!selected) return null;
  const path: VersionView[] = [];
  for (let at: VersionView | undefined = selected; at; at = at.parentId ? byId.get(at.parentId) : undefined) {
    path.unshift(at);
  }
  return { selected, path, versions };
}

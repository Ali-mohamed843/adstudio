import "server-only";
import type { AdFormatId } from "@/config/ads";
import type { WorkspaceContext } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { openTo } from "@/server/projects/projects";
import { imageUrl } from "@/server/storage/images";
import { failStuckJobs } from "./jobs";

/** Reads finished and unfinished ads for the screens. Writing them belongs to jobs.ts. */
const SMALL_WIDTH = 640;
const LARGE_WIDTH = 1200;
const STUDIO_WIDTH = 1600;
const PHOTOS_SHOWN = 40;
const HISTORY_SHOWN = 500;

export type AdView = {
  id: string;
  status: "PENDING" | "READY" | "FAILED";
  failure: string | null;
  url: string | null;
};

type Row = AdView & { publicId: string | null; version: string | null };

export const toView = ({ id, status, failure, publicId, version }: Omit<Row, "url">, width: number): AdView => ({
  id,
  status,
  failure,
  url: publicId && version ? imageUrl({ publicId, version }, width) : null,
});

/** One photo by its id, or null when this person can't open its chat. */
export async function getAd(ctx: WorkspaceContext, versionId: string): Promise<AdView | null> {
  const row = await getDb().adVersion.findFirst({ where: { id: versionId, project: openTo(ctx) } });
  return row && toView(row, LARGE_WIDTH);
}

export type KeptPhoto = {
  id: string;
  projectId: string;
  projectName: string;
  /** Whoever asked for it. */
  userId: string;
  prompt: string;
  format: AdFormatId;
  createdAt: Date;
  /** The photo this one was changed from. */
  sourceId: string | null;
  small: string;
  large: string;
};

export type PhotoPage = { photos: KeptPhoto[]; total: number; next: string | null };

/**
 * Finished photos, newest first: of one chat, or of every chat this person can open.
 * Nothing removes a finished photo, so this is everything the team has made.
 */
export async function listKeptPhotos(
  ctx: WorkspaceContext,
  filter: { projectId?: string; userId?: string; before?: string } = {},
  take = PHOTOS_SHOWN,
): Promise<PhotoPage> {
  const db = getDb();
  const where = {
    workspaceId: ctx.workspaceId, // Also on the chat, but here it lets the index skip other teams.
    status: "READY",
    projectId: filter.projectId,
    project: openTo(ctx),
    ...(filter.userId && { job: { createdByUserId: filter.userId } }),
  } as const;
  const [rows, total] = await Promise.all([
    db.adVersion.findMany({
      where,
      orderBy: { id: "desc" },
      take: take + 1,
      ...(filter.before && { cursor: { id: filter.before }, skip: 1 }),
      include: { job: true, project: { select: { name: true } } },
    }),
    db.adVersion.count({ where }),
  ]);
  const photos = rows.slice(0, take).map(
    ({ id, projectId, project, job, publicId, version, createdAt }): KeptPhoto => {
      const image = { publicId: publicId!, version: version! }; // Set together with READY.
      return {
        id,
        projectId,
        projectName: project.name,
        userId: job.createdByUserId,
        prompt: job.prompt,
        format: job.format,
        createdAt,
        sourceId: job.sourceId,
        small: imageUrl(image, SMALL_WIDTH),
        large: imageUrl(image, LARGE_WIDTH),
      };
    },
  );
  return { photos, total, next: rows.length > take ? photos[take - 1].id : null };
}

/** Everyone whose photos this person can see, for the filter above them. */
export async function listPhotographers(ctx: WorkspaceContext, projectId?: string): Promise<string[]> {
  // Grouped by the database. Prisma's `distinct` would load every request and compare them here.
  const rows = await getDb().generationJob.groupBy({
    by: ["createdByUserId"],
    where: { projectId, project: openTo(ctx), versions: { some: { status: "READY" } } },
    orderBy: { createdByUserId: "asc" },
    take: 100,
  });
  return rows.map((row) => row.createdByUserId);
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

/** Everything the studio shows around one version, or null when this person can't open its chat. */
export async function getStudio(
  ctx: WorkspaceContext,
  input: { projectId: string; versionId: string },
): Promise<Studio | null> {
  await failStuckJobs(ctx.workspaceId);
  const db = getDb();
  const scope = { projectId: input.projectId, project: openTo(ctx) };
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

import "server-only";
import type { AdFormatId } from "@/config/ads";
import { lightSchema, type Light } from "@/config/lamp";
import type { WorkspaceContext } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { failStuckJobs } from "@/server/generation/jobs";
import { toView, type AdView } from "@/server/generation/versions";
import { openTo } from "@/server/projects/projects";
import { imageUrl } from "@/server/storage/images";

/** Reads a chat as one conversation: what people said, uploaded and asked for, in order. */
const SHOT_WIDTH = 640;
const SMALL_WIDTH = 240;

type Base = { id: string; userId: string; createdAt: Date };

export type TimelineItem = Base &
  (
    | { type: "text"; text: string }
    | { type: "event"; kind: "ADDED" | "REMOVED"; subjectUserId: string }
    | { type: "upload"; url: string }
    | {
        type: "shoot";
        kind: "GENERATE" | "EDIT" | "EXTEND";
        text: string;
        /** The lamp it was shot with. Null for every other photo. */
        light: Light | null;
        format: AdFormatId;
        /** The photo that was changed. Null for new photos. */
        source: { id: string; url: string | null } | null;
        /** The product photo used, to try a failed photo again. Null once it was removed. */
        photoId: string | null;
        /** `retried` is a failed photo that someone already asked for again. */
        shots: (AdView & { retried: boolean })[];
      }
  );

export type Timeline = { items: TimelineItem[]; hasEarlier: boolean };

/** Oldest first. All ids are UUIDv7, so sorting by id puts rows of different tables in time order. */
export async function getTimeline(ctx: WorkspaceContext, projectId: string, limit: number): Promise<Timeline> {
  await failStuckJobs(ctx.workspaceId);
  const db = getDb();
  const page = {
    where: { projectId, project: openTo(ctx) },
    orderBy: { id: "desc" },
    take: limit + 1, // One more than shown tells whether there is anything earlier.
  } as const;
  const [messages, photos, jobs] = await Promise.all([
    db.chatMessage.findMany(page),
    db.productPhoto.findMany(page),
    db.generationJob.findMany({
      ...page,
      include: { source: true, versions: { orderBy: { index: "asc" } } },
    }),
  ]);

  // Trying a failed photo again uses its id as the request id, so it can happen only once.
  const requests = new Set(jobs.map((job) => job.requestId));
  const items: TimelineItem[] = [
    ...messages.map(({ id, userId, createdAt, kind, body, subjectUserId }): TimelineItem =>
      kind === "TEXT"
        ? { type: "text", id, userId, createdAt, text: body }
        : { type: "event", id, userId, createdAt, kind, subjectUserId: subjectUserId ?? userId },
    ),
    ...photos.map(
      (photo): TimelineItem => ({
        type: "upload",
        id: photo.id,
        userId: photo.uploadedByUserId,
        createdAt: photo.createdAt,
        url: imageUrl(photo, SMALL_WIDTH),
      }),
    ),
    ...jobs.map(
      (job): TimelineItem => ({
        type: "shoot",
        id: job.id,
        userId: job.createdByUserId,
        createdAt: job.createdAt,
        kind: job.kind,
        text: job.prompt,
        light: lightSchema.safeParse(job.light).data ?? null,
        format: job.format,
        source: job.source && { id: job.source.id, url: toView(job.source, SMALL_WIDTH).url },
        photoId: job.photoId,
        shots: job.versions.map((version) => ({ ...toView(version, SHOT_WIDTH), retried: requests.has(version.id) })),
      }),
    ),
  ];
  items.sort((a, b) => (a.id < b.id ? 1 : -1));
  return { items: items.slice(0, limit).reverse(), hasEarlier: items.length > limit };
}

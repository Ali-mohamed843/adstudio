import "server-only";
import { AD_FORMATS, type AdFormatId } from "@/config/ads";
import { CREDITS_PER_IMAGE } from "@/config/plans";
import type { WorkspaceContext } from "@/server/auth/session";
import { getCreditBalance, lockBalance, refundImage, reserveCredits } from "@/server/credits/credits";
import { getDb } from "@/server/db/client";
import { getProject } from "@/server/projects/projects";
import { deleteImage, imageUrl, loadImage, saveImage } from "@/server/storage/images";
import { getImageProvider, ImageError, type ImageProvider } from "./image-provider";
import { scenePrompt } from "./prompts";

/**
 * Owns the life of a paid request:
 *   startGeneration  takes the credits and writes the job, in one transaction
 *   runJob           claims the job and makes its images, after the response was sent
 *   failStuckJobs    refunds what a stopped server left behind
 * Each image is settled once, by a conditional update on its PENDING state.
 */
export type StartInput = {
  requestId: string;
  projectId: string;
  photoId: string;
  scene: string;
  format: AdFormatId;
  count: number;
};

export type StartResult = { ok: true; jobId: string } | { ok: false; message: string };

/** Longer than the slowest possible job: 30 s load, 200 s generate, 60 s save. */
const STUCK_AFTER_MS = 330_000;
const PREVIEW_WIDTH = 1000;
const JOBS_SHOWN = 30;

function providerOrNull(): ImageProvider | null {
  try {
    return getImageProvider();
  } catch (cause) {
    console.error("generation.not_configured", { reason: (cause as Error).message });
    return null;
  }
}

/** Safe to repeat: the same request id returns the first job and takes no more credits. */
export async function startGeneration(ctx: WorkspaceContext, input: StartInput): Promise<StartResult> {
  const { workspaceId, userId } = ctx;
  const { requestId, projectId, photoId, count } = input;
  const db = getDb();
  if (!providerOrNull()) return { ok: false, message: "Image generation isn’t set up yet." };
  if (!(await getProject(ctx, projectId))) return { ok: false, message: "This project no longer exists." };
  if (!(await db.productPhoto.findFirst({ where: { id: photoId, projectId, workspaceId }, select: { id: true } }))) {
    return { ok: false, message: "This photo was removed. Choose another one." };
  }
  await getCreditBalance(ctx); // Brings in this month's free credits first.

  const amount = count * CREDITS_PER_IMAGE;
  return db.$transaction(async (tx): Promise<StartResult> => {
    // Requests of one workspace take turns from here, so a repeat always sees the first job.
    const balance = await lockBalance(tx, workspaceId);
    const existing = await tx.generationJob.findUnique({
      where: { workspaceId_requestId: { workspaceId, requestId } },
      select: { id: true },
    });
    if (existing) return { ok: true, jobId: existing.id };
    if (balance < amount) {
      return { ok: false, message: `This needs ${amount} credits and the workspace has ${balance}.` };
    }

    const job = await tx.generationJob.create({
      data: {
        workspaceId,
        projectId,
        requestId,
        photoId,
        prompt: input.scene,
        format: input.format,
        createdByUserId: userId,
        versions: {
          create: Array.from({ length: count }, (_, index) => ({ index, workspaceId, projectId })),
        },
      },
      select: { id: true },
    });
    if (!(await reserveCredits(tx, { workspaceId, userId, jobId: job.id, amount }))) {
      throw new Error("The balance changed while it was locked.");
    }
    return { ok: true, jobId: job.id };
  });
}

type Slot = { id: string; workspaceId: string };

/** False when the image was already settled, for example refunded as stuck. */
async function settleReady(slot: Slot, stored: { publicId: string; version: string; width: number; height: number }) {
  const { publicId, version, width, height } = stored;
  const { count } = await getDb().adVersion.updateMany({
    where: { id: slot.id, status: "PENDING" },
    data: { status: "READY", publicId, version, width, height, settledAt: new Date() },
  });
  return count === 1;
}

/** Marks the image failed and returns its credit in one transaction, once. */
async function settleFailed(slot: Slot, failure: string): Promise<void> {
  await getDb().$transaction(async (tx) => {
    await lockBalance(tx, slot.workspaceId); // The workspace is always locked before images.
    const { count } = await tx.adVersion.updateMany({
      where: { id: slot.id, status: "PENDING" },
      data: { status: "FAILED", failure, settledAt: new Date() },
    });
    if (count === 1) {
      await refundImage(tx, { workspaceId: slot.workspaceId, imageId: slot.id, amount: CREDITS_PER_IMAGE });
    }
  });
}

const finishJobs = (ids: string[]) =>
  getDb().generationJob.updateMany({
    where: { id: { in: ids }, status: { not: "DONE" } },
    data: { status: "DONE", finishedAt: new Date() },
  });

/** Runs after the response. Calling it twice is harmless: only one call can claim the job. */
export async function runJob(jobId: string): Promise<void> {
  const db = getDb();
  const claimed = await db.generationJob.updateMany({
    where: { id: jobId, status: "QUEUED" },
    data: { status: "RUNNING" },
  });
  if (claimed.count === 0) return;

  const job = await db.generationJob.findUniqueOrThrow({
    where: { id: jobId },
    include: { photo: true, versions: { where: { status: "PENDING" } } },
  });

  const { width, height } = AD_FORMATS[job.format];
  // Shared by all variations: the photo is loaded once.
  const source = (async () => {
    if (!job.photo) throw new ImageError("The product photo was removed.");
    return { photo: await loadImage(job.photo), provider: getImageProvider() };
  })();

  // One request per image, so each shows up as soon as it is ready and can fail alone.
  await Promise.all(
    job.versions.map(async (slot) => {
      try {
        const { photo, provider } = await source;
        const data = await provider({
          model: "draft",
          prompt: scenePrompt(job.prompt),
          images: [photo],
          width,
          height,
        });
        const publicId = `adstudio/${job.workspaceId}/${job.projectId}/ads/${slot.id}`;
        const stored = await saveImage(publicId, data);
        if (!(await settleReady(slot, { ...stored, publicId }))) await deleteImage(publicId);
      } catch (cause) {
        if (!(cause instanceof ImageError)) {
          console.error("generation.image_failed", { imageId: slot.id, reason: (cause as Error).message });
        }
        await settleFailed(slot, cause instanceof ImageError ? cause.message : "The image couldn’t be finished.");
      }
    }),
  );
  await finishJobs([job.id]);
}

/** Refunds images whose server stopped. Runs when a project is opened; a late result cannot undo it. */
export async function failStuckJobs(workspaceId: string, now = new Date()): Promise<void> {
  const stuck = await getDb().generationJob.findMany({
    where: { workspaceId, status: { not: "DONE" }, createdAt: { lt: new Date(now.getTime() - STUCK_AFTER_MS) } },
    select: { id: true, versions: { where: { status: "PENDING" }, select: { id: true, workspaceId: true } } },
    take: 20,
  });
  for (const slot of stuck.flatMap((job) => job.versions)) {
    await settleFailed(slot, "The image took too long.");
  }
  if (stuck.length > 0) await finishJobs(stuck.map((job) => job.id));
}

export type AdView = {
  id: string;
  status: "PENDING" | "READY" | "FAILED";
  failure: string | null;
  url: string | null;
};

export type JobView = { id: string; scene: string; format: AdFormatId; createdAt: Date; ads: AdView[] };

export async function listJobs(ctx: WorkspaceContext, projectId: string): Promise<JobView[]> {
  await failStuckJobs(ctx.workspaceId);
  const jobs = await getDb().generationJob.findMany({
    where: { projectId, workspaceId: ctx.workspaceId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: JOBS_SHOWN,
    include: { versions: { orderBy: { index: "asc" } } },
  });
  return jobs.map((job) => ({
    id: job.id,
    scene: job.prompt,
    format: job.format,
    createdAt: job.createdAt,
    ads: job.versions.map(({ id, status, failure, publicId, version }) => ({
      id,
      status,
      failure,
      url: publicId && version ? imageUrl({ publicId, version }, PREVIEW_WIDTH) : null,
    })),
  }));
}

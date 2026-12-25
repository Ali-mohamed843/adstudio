import "server-only";
import { AD_FORMATS, type AdFormatId } from "@/config/ads";
import { lightSchema, type Light } from "@/config/lamp";
import { CREDITS_PER_IMAGE } from "@/config/plans";
import type { AdVersion, GenerationJob, ProductPhoto } from "@/generated/prisma/client";
import type { WorkspaceContext } from "@/server/auth/session";
import { getCreditBalance, lockBalance, refundImage, reserveCredits } from "@/server/credits/credits";
import { getDb } from "@/server/db/client";
import { getProject, openTo, touchProject } from "@/server/projects/projects";
import { deleteImage, loadImage, loadPaddedImage, saveImage } from "@/server/storage/images";
import { getImageProvider, ImageError, type ImageProvider, type ImageRequest } from "./image-provider";
import { editPrompt, extendPrompt, scenePrompt } from "./prompts";

/**
 * Owns the life of a paid request:
 *   start…         take the credits and write the job, in one transaction
 *   runJob         claims the job and makes its images, after the response was sent
 *   failStuckJobs  refunds what a stopped server left behind
 * Each image is settled once, by a conditional update on its PENDING state.
 */
export type StartResult = { ok: true; jobId: string; versionId: string } | { ok: false; message: string };

/** Longer than the slowest possible job: 30 s load, 200 s generate, 60 s save. */
const STUCK_AFTER_MS = 330_000;

function providerOrNull(): ImageProvider | null {
  try {
    return getImageProvider();
  } catch (cause) {
    console.error("generation.not_configured", { reason: (cause as Error).message });
    return null;
  }
}

type NewJob = {
  requestId: string;
  projectId: string;
  photoId: string | null;
  kind: "GENERATE" | "EDIT" | "EXTEND";
  sourceId?: string;
  rootId?: string;
  prompt: string;
  light?: Light | null;
  format: AdFormatId;
  count: number;
};

/**
 * Writes the job and takes its credits together. Safe to repeat: the same request id
 * returns the first job and takes no more credits.
 */
async function startJob(ctx: WorkspaceContext, input: NewJob): Promise<StartResult> {
  const { workspaceId, userId } = ctx;
  const { count, light, ...job } = input;
  if (!providerOrNull()) return { ok: false, message: "Image generation isn’t set up yet." };
  await getCreditBalance(ctx); // Brings in this month's free credits first.

  const amount = count * CREDITS_PER_IMAGE;
  const select = { id: true, versions: { orderBy: { index: "asc" }, take: 1, select: { id: true } } } as const;
  return getDb().$transaction(async (tx): Promise<StartResult> => {
    // Requests of one workspace take turns from here, so a repeat always sees the first job.
    const balance = await lockBalance(tx, workspaceId);
    const existing = await tx.generationJob.findUnique({
      where: { workspaceId_requestId: { workspaceId, requestId: job.requestId } },
      select,
    });
    if (existing) return { ok: true, jobId: existing.id, versionId: existing.versions[0].id };
    if (balance < amount) {
      return {
        ok: false,
        message: `This needs ${amount} ${amount === 1 ? "image" : "images"} and the team has ${balance} left.`,
      };
    }

    const created = await tx.generationJob.create({
      data: {
        ...job,
        light: light ?? undefined,
        workspaceId,
        createdByUserId: userId,
        versions: {
          create: Array.from({ length: count }, (_, index) => ({
            index,
            workspaceId,
            projectId: job.projectId,
          })),
        },
      },
      select,
    });
    if (!(await reserveCredits(tx, { workspaceId, userId, jobId: created.id, amount }))) {
      throw new Error("The balance changed while it was locked.");
    }
    await touchProject(tx, job.projectId, job.prompt);
    return { ok: true, jobId: created.id, versionId: created.versions[0].id };
  });
}

/** New ads from a product photo. */
export async function startGeneration(
  ctx: WorkspaceContext,
  input: {
    requestId: string;
    projectId: string;
    photoId: string;
    scene: string;
    light?: Light | null;
    format: AdFormatId;
    count: number;
  },
): Promise<StartResult> {
  const { scene, ...rest } = input;
  if (!(await getProject(ctx, input.projectId))) return { ok: false, message: "This chat no longer exists, or you’re not in it." };
  const photo = await getDb().productPhoto.findFirst({
    where: { id: input.photoId, projectId: input.projectId, workspaceId: ctx.workspaceId },
    select: { id: true },
  });
  if (!photo) return { ok: false, message: "This photo was removed. Choose another one." };
  return startJob(ctx, { ...rest, kind: "GENERATE", prompt: scene });
}

/** One changed copy of an ad. The original is never touched, so people can go back and branch. */
export async function startEdit(
  ctx: WorkspaceContext,
  input: { requestId: string; versionId: string; instruction: string },
): Promise<StartResult> {
  const { requestId, versionId, instruction } = input;
  return startFromVersion(ctx, { requestId, versionId, kind: "EDIT", prompt: instruction });
}

/** A new version of an ad in another format, with the added space filled by the image model. */
export async function startExtend(
  ctx: WorkspaceContext,
  input: { requestId: string; versionId: string; format: AdFormatId },
): Promise<StartResult> {
  const { label, ratio } = AD_FORMATS[input.format];
  return startFromVersion(ctx, { ...input, kind: "EXTEND", prompt: `Extended to ${label.toLowerCase()} ${ratio}` });
}

async function startFromVersion(
  ctx: WorkspaceContext,
  input: { requestId: string; versionId: string; kind: "EDIT" | "EXTEND"; prompt: string; format?: AdFormatId },
): Promise<StartResult> {
  const source = await getDb().adVersion.findFirst({
    where: { id: input.versionId, status: "READY", project: openTo(ctx) },
    include: { job: { select: { photoId: true, format: true, rootId: true } } },
  });
  if (!source) return { ok: false, message: "This photo isn’t ready to change." };
  if (input.format === source.job.format) return { ok: false, message: "The photo already has this shape." };
  return startJob(ctx, {
    requestId: input.requestId,
    projectId: source.projectId,
    photoId: source.job.photoId,
    kind: input.kind,
    sourceId: source.id,
    rootId: source.job.rootId ?? source.id,
    prompt: input.prompt,
    format: input.format ?? source.job.format,
    count: 1,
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

type JobInputs = Pick<GenerationJob, "kind" | "prompt" | "light" | "format"> & {
  photo: ProductPhoto | null;
  source: AdVersion | null;
};

/** Turns a job into one request for the image model. */
async function prepare(job: JobInputs): Promise<ImageRequest> {
  const { width, height } = AD_FORMATS[job.format];
  if (job.kind === "GENERATE") {
    if (!job.photo) throw new ImageError("The product photo was removed.");
    const prompt = scenePrompt(job.prompt, lightSchema.nullable().parse(job.light));
    return { model: "draft", prompt, images: [await loadImage(job.photo)], width, height };
  }

  const { publicId, version } = job.source ?? {};
  if (!publicId || !version) throw new Error("An edit needs a finished source image.");
  const source = { publicId, version };
  if (job.kind === "EXTEND") {
    const images = [await loadPaddedImage(source, { width, height })];
    return { model: "detail", prompt: extendPrompt(), images, fillTransparent: true, width, height };
  }

  // The photo keeps the product accurate over many edits. Without it, editing still works.
  const images = await Promise.all([loadImage(source), ...(job.photo ? [loadImage(job.photo)] : [])]);
  return { model: "detail", prompt: editPrompt(job.prompt, images.length > 1), images, width, height };
}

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
    include: { photo: true, source: true, versions: { where: { status: "PENDING" } } },
  });

  // Shared by all variations: the inputs are loaded once.
  const prepared = prepare(job).then((request) => ({ request, provider: getImageProvider() }));
  prepared.catch(() => {}); // Handled per image below; this covers a job with none left.

  // One request per image, so each shows up as soon as it is ready and can fail alone.
  await Promise.all(
    job.versions.map(async (slot) => {
      try {
        const { request, provider } = await prepared;
        const data = await provider(request);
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

/** Refunds images whose server stopped. Runs when a chat is opened; a late result cannot undo it. */
export async function failStuckJobs(workspaceId?: string, now = new Date()): Promise<void> {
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

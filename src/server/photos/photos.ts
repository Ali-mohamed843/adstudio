import "server-only";
import { randomUUID } from "node:crypto";
import { PHOTO_FORMATS, PHOTO_LIMITS, PHOTO_MESSAGES } from "@/config/uploads";
import type { WorkspaceContext } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { getProject, openTo, touchProject } from "@/server/projects/projects";
import {
  deleteImage,
  imageUrl,
  readImage,
  signUpload,
  type SignedUpload,
  type StoredImage,
} from "@/server/storage/images";

/**
 * Owns product photos. The file goes straight from the browser to Cloudinary, so nothing
 * the browser says about it is trusted: a photo exists only after confirmPhoto() has read
 * the stored file and checked it.
 */
export type ProductPhotoView = {
  id: string;
  url: string;
  width: number;
  height: number;
  canRemove: boolean;
};

export type PhotoResult<T = object> = ({ ok: true } & T) | { ok: false; message: string };

const PROJECT_GONE = "This chat no longer exists, or you’re not in it.";
const UPLOAD_EXPIRED = "This upload has expired. Choose the photo again.";
const ABANDONED_AFTER_MS = 24 * 60 * 60_000; // Cloudinary refuses the signature after an hour.
const PREVIEW_WIDTH = 800;
const CLEANUP_BATCH = 10; // Deleted at the same time.
const CLEANUP_BUDGET_MS = 200_000; // The scheduled request may take 300 seconds in all.

function folder(ctx: WorkspaceContext, projectId: string) {
  return `adstudio/${ctx.workspaceId}/${projectId}/photos/`;
}

export async function listPhotos(ctx: WorkspaceContext, projectId: string): Promise<ProductPhotoView[]> {
  const photos = await getDb().productPhoto.findMany({
    where: { projectId, project: openTo(ctx) },
    orderBy: { id: "desc" }, // UUIDv7, so this is the newest first.
    take: PHOTO_LIMITS.perProject,
  });
  return photos.map((photo) => ({
    id: photo.id,
    url: imageUrl(photo, PREVIEW_WIDTH),
    width: photo.width,
    height: photo.height,
    canRemove: ctx.isAdmin || photo.uploadedByUserId === ctx.userId,
  }));
}

export async function startPhotoUpload(
  ctx: WorkspaceContext,
  projectId: string,
): Promise<PhotoResult<{ upload: SignedUpload }>> {
  if (!(await getProject(ctx, projectId))) return { ok: false, message: PROJECT_GONE };

  // An early answer for the user. The limit that counts is taken under a lock on confirm.
  const count = await getDb().productPhoto.count({ where: { projectId, workspaceId: ctx.workspaceId } });
  if (count >= PHOTO_LIMITS.perProject) return { ok: false, message: PHOTO_MESSAGES.limit };

  const publicId = folder(ctx, projectId) + randomUUID();
  await getDb().pendingUpload.create({ data: { publicId } });
  return { ok: true, upload: signUpload(publicId, PHOTO_FORMATS) };
}

function findProblem(image: StoredImage): string | null {
  const { maxBytes, minSide, maxSide } = PHOTO_LIMITS;
  if (!PHOTO_FORMATS.includes(image.format)) return PHOTO_MESSAGES.type;
  if (image.bytes > maxBytes) return PHOTO_MESSAGES.size;
  if (Math.min(image.width, image.height) < minSide || Math.max(image.width, image.height) > maxSide) {
    return PHOTO_MESSAGES.dimensions;
  }
  return null;
}

/**
 * Deletes a file that no row points to any more. When Cloudinary can't be reached, its
 * address goes on the list of abandoned uploads, so the daily cleanup tries again.
 */
async function discardFile(publicId: string, createdAt = new Date()): Promise<boolean> {
  if (await deleteImage(publicId)) return true;
  await getDb().pendingUpload.createMany({ data: [{ publicId, createdAt }], skipDuplicates: true });
  return false;
}

const isSaved = async (publicId: string) => (await getDb().productPhoto.count({ where: { publicId } })) > 0;

/** Safe to repeat: confirming an upload that is already saved succeeds and changes nothing. */
export async function confirmPhoto(
  ctx: WorkspaceContext,
  input: { projectId: string; publicId: string },
): Promise<PhotoResult> {
  const { projectId, publicId } = input;
  // Only addresses this server issued for this workspace and project can be attached to it.
  if (!publicId.startsWith(folder(ctx, projectId))) {
    return { ok: false, message: "This upload doesn’t belong to this chat." };
  }

  // The rest asks Cloudinary, so first make sure that there is a reason to. The upload is
  // looked up before the photo: a confirm that finishes in between turns one into the other.
  const isWaiting = (await getDb().pendingUpload.count({ where: { publicId } })) > 0;
  const isOpen = (await getProject(ctx, projectId)) !== null;
  if (!isWaiting) {
    if (!isOpen) return { ok: false, message: PROJECT_GONE };
    return (await isSaved(publicId)) ? { ok: true } : { ok: false, message: UPLOAD_EXPIRED };
  }
  if (!isOpen) {
    // Archived during the upload. Only whoever started the upload knows this address.
    if ((await getDb().pendingUpload.deleteMany({ where: { publicId } })).count > 0) await discardFile(publicId);
    return { ok: false, message: PROJECT_GONE };
  }

  // Read before the transaction: no lock is held while waiting for another service.
  const image = await readImage(publicId);
  if (!image) return { ok: false, message: "The upload didn’t finish. Choose the photo again." };

  const problem = findProblem(image);
  if (problem) {
    await discardFile(publicId);
    return { ok: false, message: problem };
  }

  const rejected = await getDb().$transaction(async (tx) => {
    // Uploads to one project take turns here, so two cannot both see the last free place.
    await tx.$queryRaw`SELECT "id" FROM "Project" WHERE "id" = ${projectId}::uuid FOR NO KEY UPDATE`;
    const open = await tx.project.findFirst({ where: { ...openTo(ctx), id: projectId }, select: { id: true } });
    if (!open) return PROJECT_GONE;

    // Checked before the limit, so repeating the request that took the last place still succeeds.
    if (await tx.productPhoto.findUnique({ where: { publicId }, select: { id: true } })) return null;
    if ((await tx.productPhoto.count({ where: { projectId } })) >= PHOTO_LIMITS.perProject) {
      return PHOTO_MESSAGES.limit;
    }
    // Taking the row settles who owns the file: this photo, or the cleanup of old uploads.
    if ((await tx.pendingUpload.deleteMany({ where: { publicId } })).count === 0) return UPLOAD_EXPIRED;

    await tx.productPhoto.create({
      data: { ...image, publicId, projectId, workspaceId: ctx.workspaceId, uploadedByUserId: ctx.userId },
    });
    await touchProject(tx, projectId);
    return null;
  });

  if (rejected) {
    // A repeated confirm can be rejected after the photo was saved, for example once the
    // project is archived. That file is in use and must stay.
    if (!(await isSaved(publicId))) await discardFile(publicId);
    return { ok: false, message: rejected };
  }
  return { ok: true };
}

/** Only the uploader or an admin may remove a photo. The row goes first, so no page shows a missing file. */
export async function removePhoto(ctx: WorkspaceContext, photoId: string): Promise<boolean> {
  const photo = await getDb().productPhoto.findFirst({
    where: {
      id: photoId,
      project: openTo(ctx),
      ...(!ctx.isAdmin && { uploadedByUserId: ctx.userId }),
    },
    select: { id: true, publicId: true, projectId: true },
  });
  if (!photo) return false;

  // deleteMany does not fail when a second click removed the row first.
  await getDb().productPhoto.deleteMany({ where: { id: photo.id } });
  await touchProject(getDb(), photo.projectId);
  await discardFile(photo.publicId);
  return true;
}

/**
 * Deletes files that were uploaded and never confirmed, for example because the tab was
 * closed. Goes on until none are left or the time is over, and returns how many are gone.
 */
export async function removeAbandonedUploads(now = new Date(), budgetMs = CLEANUP_BUDGET_MS): Promise<number> {
  const db = getDb();
  const stopAt = Date.now() + budgetMs;
  const isOld = { createdAt: { lt: new Date(now.getTime() - ABANDONED_AFTER_MS) } };
  let removed = 0;
  let last: { publicId: string; createdAt: Date } | undefined;
  while (Date.now() < stopAt) {
    const batch = await db.pendingUpload.findMany({
      where: {
        ...isOld,
        // Moves past files that couldn't be deleted. They are back on the list for the next run.
        ...(last && {
          OR: [{ createdAt: { gt: last.createdAt } }, { createdAt: last.createdAt, publicId: { gt: last.publicId } }],
        }),
      },
      orderBy: [{ createdAt: "asc" }, { publicId: "asc" }],
      take: CLEANUP_BATCH,
    });
    if (batch.length === 0) break;
    const results = await Promise.all(
      batch.map(async ({ publicId, createdAt }) => {
        // Whoever deletes the row owns the file, so a confirm at this moment cannot lose its photo.
        const { count } = await db.pendingUpload.deleteMany({ where: { publicId } });
        return count > 0 && (await discardFile(publicId, createdAt));
      }),
    );
    removed += results.filter(Boolean).length;
    last = batch.at(-1);
  }
  return removed;
}

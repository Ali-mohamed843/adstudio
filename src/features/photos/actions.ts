"use server";

import { z } from "zod";
import { runAction } from "@/server/actions/run-action";
import { confirmPhoto, removePhoto, startPhotoUpload } from "@/server/photos/photos";

const uuid = z.uuid();
const confirmSchema = z.object({ projectId: uuid, publicId: z.string().max(255) });

export async function startPhotoUploadAction(projectId: unknown) {
  return runAction({ schema: uuid, limit: "upload" }, projectId, startPhotoUpload);
}

export async function confirmPhotoAction(input: unknown) {
  return runAction({ schema: confirmSchema, limit: "confirm" }, input, confirmPhoto);
}

export async function removePhotoAction(photoId: unknown) {
  return runAction({ schema: uuid, limit: "change" }, photoId, async (ctx, id) =>
    (await removePhoto(ctx, id))
      ? ({ ok: true } as const)
      : ({ ok: false, message: "This photo is already gone, or you can’t remove it." } as const),
  );
}

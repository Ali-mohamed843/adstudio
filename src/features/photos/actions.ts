"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireWorkspace } from "@/server/auth/session";
import { confirmPhoto, removePhoto, startPhotoUpload } from "@/server/photos/photos";

const uuid = z.uuid();
const confirmSchema = z.object({ projectId: uuid, publicId: z.string().max(255) });
const INVALID = { ok: false, message: "Reload the page and try again." } as const;

export async function startPhotoUploadAction(projectId: unknown) {
  const ctx = await requireWorkspace();
  const parsed = uuid.safeParse(projectId);
  return parsed.success ? startPhotoUpload(ctx, parsed.data) : INVALID;
}

export async function confirmPhotoAction(input: unknown) {
  const ctx = await requireWorkspace();
  const parsed = confirmSchema.safeParse(input);
  if (!parsed.success) return INVALID;

  const result = await confirmPhoto(ctx, parsed.data);
  if (result.ok) refresh();
  return result;
}

export async function removePhotoAction(photoId: unknown) {
  const ctx = await requireWorkspace();
  const parsed = uuid.safeParse(photoId);
  if (!parsed.success) return INVALID;

  if (!(await removePhoto(ctx, parsed.data))) {
    return { ok: false, message: "This photo is already gone, or you can’t remove it." } as const;
  }
  refresh();
  return { ok: true } as const;
}

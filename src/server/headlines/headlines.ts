import "server-only";
import { AD_FORMATS, type AdFormatId } from "@/config/ads";
import { EMPTY_HEADLINE, headlineSchema, type Headline } from "@/config/headline";
import type { WorkspaceContext } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { openTo } from "@/server/projects/projects";
import { croppedUrl } from "@/server/storage/images";

/** Owns the headline of an ad and what the export screen needs to draw it. */
export type ExportData = {
  versionId: string;
  format: AdFormatId;
  /** The picture in each format, cropped around the subject where the shape differs. */
  pictures: Record<AdFormatId, string>;
  headline: Headline;
};

function findReady(ctx: WorkspaceContext, versionId: string, projectId?: string) {
  return getDb().adVersion.findFirst({
    where: { id: versionId, projectId, status: "READY", project: openTo(ctx) },
    include: { headline: true, job: { select: { format: true } } },
  });
}

export async function getExport(
  ctx: WorkspaceContext,
  input: { projectId: string; versionId: string },
): Promise<ExportData | null> {
  const ad = await findReady(ctx, input.versionId, input.projectId);
  if (!ad?.publicId || !ad.version) return null;
  const image = { publicId: ad.publicId, version: ad.version };
  return {
    versionId: ad.id,
    format: ad.job.format,
    pictures: {
      SQUARE: croppedUrl(image, AD_FORMATS.SQUARE),
      PORTRAIT: croppedUrl(image, AD_FORMATS.PORTRAIT),
      LANDSCAPE: croppedUrl(image, AD_FORMATS.LANDSCAPE),
    },
    // A headline saved in an older shape falls back to empty instead of breaking the page.
    headline: headlineSchema.safeParse(ad.headline?.content).data ?? EMPTY_HEADLINE,
  };
}

/** The last save wins. Saving is free and the text is short, so nobody is locked out. */
export async function saveHeadline(ctx: WorkspaceContext, versionId: string, headline: Headline): Promise<boolean> {
  if (!(await findReady(ctx, versionId))) return false;
  const data = { content: headline, updatedByUserId: ctx.userId };
  await getDb().adHeadline.upsert({ where: { versionId }, create: { versionId, ...data }, update: data });
  return true;
}

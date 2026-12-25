"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { LAMP_IS_OPEN, lightSchema } from "@/config/lamp";
import { generateSchema } from "@/features/generation/schemas";
import { requireWorkspace } from "@/server/auth/session";
import { runJob, startGeneration } from "@/server/generation/jobs";
import { getAd } from "@/server/generation/versions";
import { beginShot, clearShot, finishShot } from "@/server/lamp/lamp";
import { isWithinLimit, TOO_FAST } from "@/server/limits/rate-limit";

export type ShootResult = { ok: true } | { ok: false; message: string };

const shootSchema = generateSchema
  .pick({ requestId: true, projectId: true, photoId: true, scene: true })
  .extend({ light: lightSchema });

const REFUSED = {
  busy: "A photo is being made with this lamp. Wait until it’s there.",
  ended: "This lamp has ended. Reload the page and try again.",
};

/** One photo of the product in the light of the lamp. Costs one image, like any other photo. */
export async function shootAction(input: unknown): Promise<ShootResult> {
  const ctx = await requireWorkspace();
  const parsed = shootSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  if (!LAMP_IS_OPEN) return { ok: false, message: REFUSED.ended };
  if (!(await isWithinLimit(ctx, "image"))) return { ok: false, message: TOO_FAST };

  const { requestId, projectId, scene, light } = parsed.data;
  const claim = beginShot(ctx, projectId, { id: requestId, scene, light });
  if (claim === "repeat") return { ok: true };
  if (claim !== "begun") return { ok: false, message: REFUSED[claim] };

  const started = await startGeneration(ctx, { ...parsed.data, format: "PORTRAIT", count: 1 }).catch((cause) => {
    finishShot(ctx, projectId, requestId, null);
    throw cause;
  });
  if (!started.ok) {
    finishShot(ctx, projectId, requestId, null);
    return started;
  }
  after(async () => {
    const ad = await runJob(started.jobId)
      .then(() => getAd(ctx, started.versionId))
      .catch(() => null);
    finishShot(
      ctx,
      projectId,
      requestId,
      ad?.url
        ? { status: "ready", url: ad.url }
        : { status: "failed", message: ad?.failure ?? "We lost sight of this photo. Look for it in the chat." },
    );
  });
  refresh();
  return { ok: true };
}

/** The big screen goes back to moving the light, and the phone with it. */
export async function moveAgainAction(chatId: unknown): Promise<void> {
  const ctx = await requireWorkspace();
  const projectId = z.uuid().safeParse(chatId).data;
  if (projectId) clearShot({ ctx, projectId });
}

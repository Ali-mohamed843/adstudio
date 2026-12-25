"use server";

import { z } from "zod";
import { headlineSchema } from "@/config/headline";
import { requireWorkspace } from "@/server/auth/session";
import { isWithinLimit } from "@/server/limits/rate-limit";
import { saveHeadline } from "@/server/headlines/headlines";

const saveSchema = z.object({ versionId: z.uuid(), headline: headlineSchema });

export async function saveHeadlineAction(input: unknown): Promise<boolean> {
  const ctx = await requireWorkspace();
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success || !(await isWithinLimit(ctx, "headline"))) return false;
  return saveHeadline(ctx, parsed.data.versionId, parsed.data.headline);
}

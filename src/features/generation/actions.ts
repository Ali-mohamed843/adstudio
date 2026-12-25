"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { requireWorkspace } from "@/server/auth/session";
import { runJob, startGeneration, type StartResult } from "@/server/generation/jobs";
import { generateSchema } from "./schemas";

export async function generateAdsAction(input: unknown): Promise<StartResult> {
  const ctx = await requireWorkspace();
  const parsed = generateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const result = await startGeneration(ctx, parsed.data);
  if (result.ok) {
    // Runs for repeats too: if the first request died before starting the job, this one does.
    after(() => runJob(result.jobId));
    refresh();
  }
  return result;
}

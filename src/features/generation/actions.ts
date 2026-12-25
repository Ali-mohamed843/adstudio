"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { requireWorkspace } from "@/server/auth/session";
import { runJob, startEdit, startExtend, startGeneration, type StartResult } from "@/server/generation/jobs";
import { editSchema, extendSchema, generateSchema } from "./schemas";

export async function generateAdsAction(input: unknown): Promise<StartResult> {
  const ctx = await requireWorkspace();
  const parsed = generateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  return runAfterResponse(await startGeneration(ctx, parsed.data));
}

export async function editAdAction(input: unknown): Promise<StartResult> {
  const ctx = await requireWorkspace();
  const parsed = editSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  return runAfterResponse(await startEdit(ctx, parsed.data));
}

export async function extendAdAction(input: unknown): Promise<StartResult> {
  const ctx = await requireWorkspace();
  const parsed = extendSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Reload the page and try again." };

  return runAfterResponse(await startExtend(ctx, parsed.data));
}

function runAfterResponse(result: StartResult): StartResult {
  if (result.ok) {
    // Runs for repeats too: if the first request died before starting the job, this one does.
    after(() => runJob(result.jobId));
    refresh();
  }
  return result;
}

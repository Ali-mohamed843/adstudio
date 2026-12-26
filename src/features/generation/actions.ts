"use server";

import { after } from "next/server";
import { runAction } from "@/server/actions/run-action";
import { runJob, startEdit, startExtend, startGeneration, type StartResult } from "@/server/generation/jobs";
import { editSchema, extendSchema, generateSchema } from "./schemas";

export async function generateAdsAction(input: unknown): Promise<StartResult> {
  return runAction({ schema: generateSchema, limit: "image" }, input, async (ctx, data) =>
    runAfterResponse(await startGeneration(ctx, data)),
  );
}

export async function editAdAction(input: unknown): Promise<StartResult> {
  return runAction({ schema: editSchema, limit: "image" }, input, async (ctx, data) =>
    runAfterResponse(await startEdit(ctx, data)),
  );
}

export async function extendAdAction(input: unknown): Promise<StartResult> {
  return runAction({ schema: extendSchema, limit: "image" }, input, async (ctx, data) =>
    runAfterResponse(await startExtend(ctx, data)),
  );
}

function runAfterResponse(result: StartResult): StartResult {
  // Runs for repeats too: if the first request died before starting the job, this one does.
  if (result.ok) after(() => runJob(result.jobId));
  return result;
}

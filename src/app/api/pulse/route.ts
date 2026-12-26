import { after } from "next/server";
import { z } from "zod";
import { requireWorkspace } from "@/server/auth/session";
import { hasLostJobs, recoverJobs } from "@/server/generation/jobs";
import { getPulse } from "@/server/projects/projects";

/** A lost photo is made again after the answer was sent. */
export const maxDuration = 300;

/** Open screens ask this every few seconds and reload their data only when the answer changes. */
export async function GET(request: Request) {
  const ctx = await requireWorkspace();
  const chat = z.uuid().safeParse(new URL(request.url).searchParams.get("chat")).data;
  const [pulse, hasLost] = await Promise.all([getPulse(ctx, chat), chat ? hasLostJobs(ctx.workspaceId) : false]);
  // Someone may be watching a photo whose server stopped.
  if (hasLost) after(() => recoverJobs(ctx.workspaceId));
  return Response.json({ pulse });
}

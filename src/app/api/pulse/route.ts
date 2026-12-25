import { z } from "zod";
import { requireWorkspace } from "@/server/auth/session";
import { failStuckJobs } from "@/server/generation/jobs";
import { getPulse } from "@/server/projects/projects";

/** Open screens ask this every few seconds and reload their data only when the answer changes. */
export async function GET(request: Request) {
  const ctx = await requireWorkspace();
  const chat = z.uuid().safeParse(new URL(request.url).searchParams.get("chat")).data;
  // Someone may be watching a photo whose server stopped. This gives the image back.
  if (chat) await failStuckJobs(ctx.workspaceId);
  return Response.json({ pulse: await getPulse(ctx, chat) });
}

import "server-only";
import type { WorkspaceContext } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { getProject, touchProject } from "@/server/projects/projects";
import type { ChatResult } from "./members";

/** Saves something a person said. It costs nothing. Safe to repeat: one request id is one message. */
export async function postMessage(
  ctx: WorkspaceContext,
  input: { projectId: string; requestId: string; text: string },
): Promise<ChatResult> {
  const { projectId, requestId, text } = input;
  if (!(await getProject(ctx, projectId))) {
    return { ok: false, message: "This chat no longer exists, or you’re not in it." };
  }
  await getDb().$transaction(async (tx) => {
    const { count } = await tx.chatMessage.createMany({
      data: [{ projectId, requestId, body: text, workspaceId: ctx.workspaceId, userId: ctx.userId }],
      skipDuplicates: true,
    });
    if (count === 1) await touchProject(tx, projectId, text);
  });
  return { ok: true };
}

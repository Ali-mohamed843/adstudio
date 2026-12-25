import "server-only";
import { toPeople } from "@/lib/people";
import { getMemberNames } from "@/server/auth/members";
import type { WorkspaceContext } from "@/server/auth/session";
import { listProjects } from "@/server/projects/projects";

/** One page of chats, newest first, with everyone named in them. */
export async function loadChats(ctx: WorkspaceContext, after?: string) {
  const { projects: chats, nextCursor } = await listProjects(ctx, after);
  const ids = [...new Set(chats.flatMap((chat) => [...chat.memberIds, ...(chat.last ? [chat.last.userId] : [])]))];
  return { chats, nextCursor, people: toPeople(ids, await getMemberNames(ids), ctx.userId) };
}

import "server-only";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { ensureWorkspace } from "@/server/workspaces/workspaces";

export type WorkspaceContext = {
  workspaceId: string;
  userId: string;
  isAdmin: boolean;
};

/**
 * The only way pages, actions and route handlers learn who is asking. The workspace id
 * always comes from the verified session, never from the URL or request body.
 *
 * `cache` limits this to one check per request when several components need it.
 */
export const requireWorkspace = cache(async (): Promise<WorkspaceContext> => {
  // Private data is never prerendered. Prisma also reads the clock, which Next.js rejects
  // while prerendering, so everything after this line runs only for a real request.
  await connection();
  const { userId, orgId, has } = await auth.protect();

  // Clerk asks for a workspace at sign-in, but someone can be removed from theirs mid-session.
  if (!orgId) redirect("/choose-workspace");

  await ensureWorkspace(orgId);
  return { workspaceId: orgId, userId, isAdmin: has({ role: "org:admin" }) };
});

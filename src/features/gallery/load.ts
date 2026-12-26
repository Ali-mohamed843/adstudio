import "server-only";
import { z } from "zod";
import { toPeople } from "@/lib/people";
import { getMemberNames } from "@/server/auth/members";
import type { WorkspaceContext } from "@/server/auth/session";
import { listKeptPhotos, listPhotographers } from "@/server/generation/versions";

const search = z.object({
  by: z.string().max(100).optional().catch(undefined),
  before: z.uuid().optional().catch(undefined),
});

/** What both walls of photos show: one chat's, and everyone's. An edited link falls back to all photos. */
export async function loadGallery(ctx: WorkspaceContext, params: object, projectId?: string) {
  const { by, before } = search.parse(params);
  const [page, ids] = await Promise.all([
    listKeptPhotos(ctx, { projectId, userId: by, before }),
    listPhotographers(ctx, projectId),
  ]);
  const people = toPeople(ids, await getMemberNames(ids), ctx.userId);
  const older = page.next && new URLSearchParams({ ...(by && { by }), before: page.next }).toString();
  return { ...page, people, by, older };
}

export const countPhotos = (count: number) => `${count} ${count === 1 ? "photo" : "photos"}`;

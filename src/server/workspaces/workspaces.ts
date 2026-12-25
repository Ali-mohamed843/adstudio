import "server-only";
import { getDb } from "@/server/db/client";

/**
 * Creates the local row the first time a workspace is used. `skipDuplicates` compiles
 * to ON CONFLICT DO NOTHING, so parallel first requests cannot fail on the primary key.
 */
export async function ensureWorkspace(workspaceId: string): Promise<void> {
  await getDb().workspace.createMany({ data: [{ id: workspaceId }], skipDuplicates: true });
}

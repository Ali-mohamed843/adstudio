import "server-only";
import { getDb } from "@/server/db/client";

/** Workspaces this server has already seen. Their rows are never deleted, so this can't go stale. */
const known = new Set<string>();
const KNOWN_MAX = 10_000;

/**
 * Creates the local row the first time a workspace is used. `skipDuplicates` compiles
 * to ON CONFLICT DO NOTHING, so parallel first requests cannot fail on the primary key.
 * Every request calls this, so each server writes only once per workspace.
 */
export async function ensureWorkspace(workspaceId: string): Promise<void> {
  if (known.has(workspaceId)) return;
  await getDb().workspace.createMany({ data: [{ id: workspaceId }], skipDuplicates: true });
  if (known.size >= KNOWN_MAX) known.clear();
  known.add(workspaceId);
}

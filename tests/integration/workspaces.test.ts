import { randomUUID } from "node:crypto";
import { afterAll, expect, it } from "vitest";
import { getDb } from "@/server/db/client";
import { ensureWorkspace } from "@/server/workspaces/workspaces";

afterAll(() => getDb().$disconnect());

it("creates one workspace when many first requests arrive together", async () => {
  const id = `org_${randomUUID()}`;

  await Promise.all(Array.from({ length: 20 }, () => ensureWorkspace(id)));

  expect(await getDb().workspace.count({ where: { id } })).toBe(1);
});

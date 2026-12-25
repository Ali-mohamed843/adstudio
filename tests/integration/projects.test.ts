import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { WorkspaceContext } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import {
  archiveProject,
  createProject,
  getProject,
  getPulse,
  listProjects,
  renameProject,
  shortName,
} from "@/server/projects/projects";
import { ensureWorkspace } from "@/server/workspaces/workspaces";

let owner: WorkspaceContext;
let teammate: WorkspaceContext;
let outsider: WorkspaceContext;

beforeEach(async () => {
  const workspaceId = `org_${randomUUID()}`;
  owner = { workspaceId, userId: "user_owner", isAdmin: false };
  teammate = { workspaceId, userId: "user_teammate", isAdmin: false };
  outsider = { workspaceId: `org_${randomUUID()}`, userId: "user_outsider", isAdmin: true };
  await Promise.all([ensureWorkspace(workspaceId), ensureWorkspace(outsider.workspaceId)]);
});

afterAll(() => getDb().$disconnect());

const create = (ctx: WorkspaceContext, name = "Launch") =>
  createProject(ctx, { name, requestId: randomUUID() });

describe("creating", () => {
  it("creates one project when the same request arrives 10 times at once", async () => {
    const input = { name: "Launch", requestId: randomUUID() };

    const results = await Promise.all(Array.from({ length: 10 }, () => createProject(owner, input)));

    expect(new Set(results.map((project) => project.id)).size).toBe(1);
    expect((await listProjects(owner)).projects).toHaveLength(1);
  });

  it("keeps the same request id in two workspaces apart", async () => {
    const input = { name: "Launch", requestId: randomUUID() };
    const [mine, theirs] = await Promise.all([createProject(owner, input), createProject(outsider, input)]);
    expect(mine.id).not.toBe(theirs.id);
  });
});

describe("access", () => {
  it("opens a chat for its members and admins, and hides it from everyone else", async () => {
    const { id } = await create(owner);

    expect(await getProject(owner, id)).toMatchObject({ id });
    expect(await getProject({ ...teammate, isAdmin: true }, id)).toMatchObject({ id });
    for (const stranger of [teammate, outsider]) {
      expect(await getProject(stranger, id)).toBeNull();
      expect((await listProjects(stranger)).projects).toEqual([]);
      expect(await renameProject(stranger, { projectId: id, name: "Taken" })).toBe(false);
      expect(await archiveProject(stranger, id)).toBe(false);
      expect(await getPulse(stranger, id)).toBeNull();
    }
    expect(await getProject(owner, id)).toMatchObject({ name: "Launch" });
  });

  it("lets only the creator or an admin archive", async () => {
    const [first, second] = await Promise.all([create(owner), create(owner)]);
    await getDb().projectMember.create({
      data: { projectId: first.id, workspaceId: owner.workspaceId, userId: teammate.userId, addedByUserId: owner.userId },
    });

    expect(await archiveProject(teammate, first.id)).toBe(false);
    expect(await archiveProject(owner, first.id)).toBe(true);
    expect(await archiveProject({ ...teammate, isAdmin: true }, second.id)).toBe(true);
    expect(await getProject(owner, first.id)).toBeNull();
  });
});

it.each([
  ["Turn it to dusk", "Turn it to dusk"],
  ["  On wet\nsand  ", "On wet sand"],
  ["On wet sand at sunrise, with small waves behind it and shells", "On wet sand at sunrise, with small…"],
  ["x".repeat(60), `${"x".repeat(40)}…`],
])("names a chat after its first words: %j", (words, name) => {
  expect(shortName(words)).toBe(name);
});

it("pages through every project once, newest first", async () => {
  for (let index = 0; index < 30; index++) await create(owner, `Project ${index}`);

  const first = await listProjects(owner);
  const second = await listProjects(owner, first.nextCursor!);

  expect(first.projects).toHaveLength(24);
  expect(first.projects[0].name).toBe("Project 29");
  expect(second.projects).toHaveLength(6);
  expect(second.nextCursor).toBeNull();
  expect(new Set([...first.projects, ...second.projects].map((p) => p.id)).size).toBe(30);
});

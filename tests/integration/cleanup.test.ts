import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { field, startService } from "../helpers/local-service";

/** The scheduled cleanup through its real address, after a bad day. */
const broken = `broken/${randomUUID()}`;
const deleted = new Set<string>();
const cloudinary = await startService(({ body }) => {
  const publicId = field(body, "public_id")!;
  if (publicId.startsWith(broken)) return { status: 500, json: { error: { message: "can't delete" } } };
  deleted.add(publicId);
  return { status: 200, json: { result: "ok" } };
});
vi.stubEnv("CLOUDINARY_URL", `cloudinary://key:secret@demo?upload_prefix=${cloudinary.url}`);
vi.stubEnv("CLOUDINARY_CLOUD_NAME", "demo");
vi.stubEnv("CLOUDINARY_API_KEY", "key");
vi.stubEnv("CLOUDINARY_API_SECRET", "secret");
vi.stubEnv("CRON_SECRET", "a-long-test-value-for-cron");

const { GET } = await import("@/app/api/cron/cleanup/route");
const { getDb } = await import("@/server/db/client");
const { ensureWorkspace } = await import("@/server/workspaces/workspaces");

const db = getDb();
const old = new Date("2019-01-01T00:00:00Z");
beforeAll(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterAll(async () => {
  await db.pendingUpload.deleteMany({ where: { publicId: { startsWith: broken } } });
  await cloudinary.stop();
  await db.$disconnect();
});

const cleanUp = () =>
  GET(new Request("https://app.test/api/cron/cleanup", { headers: { authorization: "Bearer a-long-test-value-for-cron" } }));

it("deletes every abandoned upload in one run, also behind files that can't be deleted", async () => {
  const tag = randomUUID();
  const mine = Array.from({ length: 330 }, (_, i) => `${tag}/${i}`);
  // The broken ones are the oldest, so they come first in every run.
  await db.pendingUpload.createMany({
    data: Array.from({ length: 120 }, (_, i) => ({ publicId: `${broken}/${i}`, createdAt: new Date("2018-06-01") })),
  });
  await db.pendingUpload.createMany({ data: mine.map((publicId) => ({ publicId, createdAt: old })) });

  expect((await cleanUp()).status).toBe(200);
  expect(mine.filter((publicId) => !deleted.has(publicId))).toEqual([]);
  expect(await db.pendingUpload.count({ where: { publicId: { startsWith: tag } } })).toBe(0);
  // What couldn't be deleted is remembered for the next run.
  expect(await db.pendingUpload.count({ where: { publicId: { startsWith: broken } } })).toBe(120);
}, 60_000);

it("gives back every image of an outage in one run, once", async () => {
  const workspaceId = `org_${randomUUID()}`;
  await ensureWorkspace(workspaceId);
  const project = await db.project.create({
    data: { workspaceId, requestId: randomUUID(), name: "Outage", createdByUserId: "user" },
  });
  for (let i = 0; i < 70; i++) {
    await db.generationJob.create({
      data: {
        workspaceId, projectId: project.id, requestId: randomUUID(), prompt: "x", format: "SQUARE", status: "RUNNING",
        createdByUserId: "user", createdAt: old,
        versions: { create: [{ index: 0, workspaceId, projectId: project.id }] },
      },
    });
  }
  await cleanUp();
  await cleanUp();
  expect(await db.adVersion.count({ where: { workspaceId, status: "PENDING" } })).toBe(0);
  expect((await db.workspace.findUniqueOrThrow({ where: { id: workspaceId } })).creditBalance).toBe(70);
}, 60_000);

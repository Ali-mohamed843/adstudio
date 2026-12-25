import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it, vi } from "vitest";

const storage = vi.hoisted(() => ({
  readImage: vi.fn(),
  deleteImage: vi.fn(),
  signUpload: vi.fn((publicId: string) => ({ url: "https://example.test", fields: {}, publicId })),
}));
vi.mock("@/server/storage/images", () => storage);

const { GET } = await import("@/app/api/cron/cleanup/route");
const { getDb } = await import("@/server/db/client");
const { isWithinLimit } = await import("@/server/limits/rate-limit");
const { confirmPhoto, removeAbandonedUploads, startPhotoUpload } = await import("@/server/photos/photos");
const { createProject } = await import("@/server/projects/projects");
const { ensureWorkspace } = await import("@/server/workspaces/workspaces");

const db = getDb();
const newContext = () => ({ workspaceId: `org_${randomUUID()}`, userId: `user_${randomUUID()}`, isAdmin: true });
const longAgo = new Date("2020-01-01T00:00:00Z");
const soonAfter = new Date("2020-01-03T00:00:00Z"); // Leaves uploads of other test files alone.

beforeEach(() => {
  vi.clearAllMocks();
  storage.deleteImage.mockResolvedValue(true);
  storage.readImage.mockResolvedValue({ version: "1", format: "png", width: 1200, height: 1200, bytes: 1 });
});
afterAll(() => db.$disconnect());

async function upload() {
  const ctx = newContext();
  await ensureWorkspace(ctx.workspaceId);
  const projectId = (await createProject(ctx, { name: "Launch", requestId: randomUUID() })).id;
  const result = await startPhotoUpload(ctx, projectId);
  if (!result.ok) throw new Error(result.message);
  const { publicId } = result.upload;
  const age = () => db.pendingUpload.updateMany({ where: { publicId }, data: { createdAt: longAgo } });
  return { publicId, age, confirm: () => confirmPhoto(ctx, { projectId, publicId }) };
}

it("lets exactly 20 of 40 parallel image requests through, and other people are not affected", async () => {
  const [busy, calm] = [newContext(), newContext()];
  const answers = await Promise.all(Array.from({ length: 40 }, () => isWithinLimit(busy, "image")));
  expect(answers.filter(Boolean)).toHaveLength(20);
  expect(await isWithinLimit(calm, "image")).toBe(true);

  await db.rateLimit.update({ where: { key: `image:${busy.userId}` }, data: { windowStart: longAgo } });
  expect(await isWithinLimit(busy, "image")).toBe(true);
});

it("removes an abandoned upload, but never a saved photo", async () => {
  const [abandoned, saved] = [await upload(), await upload()];
  expect(await saved.confirm()).toEqual({ ok: true });
  await Promise.all([abandoned.age(), saved.age()]);
  await removeAbandonedUploads(soonAfter);
  expect(storage.deleteImage.mock.calls).toEqual([[abandoned.publicId]]);
  expect((await abandoned.confirm()).ok).toBe(false);
});

it("keeps either the photo or the cleanup when both happen at once, never a photo without a file", async () => {
  const photo = await upload();
  await photo.age();
  const [confirmed] = await Promise.all([photo.confirm(), removeAbandonedUploads(soonAfter)]);
  const deleted = storage.deleteImage.mock.calls.some(([publicId]) => publicId === photo.publicId);
  expect(deleted).toBe(!confirmed.ok);
});

it("tries again later when a file can't be deleted", async () => {
  const photo = await upload();
  await photo.age();
  storage.deleteImage.mockResolvedValueOnce(false);
  expect(await removeAbandonedUploads(soonAfter)).toBe(0);
  expect(await removeAbandonedUploads(soonAfter)).toBe(1);
});

it("runs the cleanup only with the secret", async () => {
  vi.stubEnv("CRON_SECRET", "a-long-test-value-for-cron");
  const call = (authorization?: string) =>
    GET(new Request("https://app.test/api/cron/cleanup", { headers: authorization ? { authorization } : {} }));
  expect((await call()).status).toBe(401);
  expect((await call("Bearer wrong")).status).toBe(401);
});

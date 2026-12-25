import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { PHOTO_LIMITS, PHOTO_MESSAGES } from "@/config/uploads";
import type { WorkspaceContext } from "@/server/auth/session";
import type { StoredImage } from "@/server/storage/images";

const storage = vi.hoisted(() => ({
  readImage: vi.fn(),
  deleteImage: vi.fn(),
  imageUrl: vi.fn(() => "https://example.test/image"),
  signUpload: vi.fn((publicId: string) => ({ url: "https://example.test", fields: {}, publicId })),
}));
vi.mock("@/server/storage/images", () => storage);

const { getDb } = await import("@/server/db/client");
const { archiveProject, createProject } = await import("@/server/projects/projects");
const { ensureWorkspace } = await import("@/server/workspaces/workspaces");
const { confirmPhoto, listPhotos, removePhoto, startPhotoUpload } = await import("@/server/photos/photos");

const good: StoredImage = { version: "1", format: "png", width: 1200, height: 1200, bytes: 500_000 };
let owner: WorkspaceContext;
let outsider: WorkspaceContext;
let projectId: string;

beforeEach(async () => {
  vi.clearAllMocks();
  storage.readImage.mockResolvedValue(good);
  owner = { workspaceId: `org_${randomUUID()}`, userId: "user_owner", isAdmin: false };
  outsider = { workspaceId: `org_${randomUUID()}`, userId: "user_outsider", isAdmin: true };
  await Promise.all([ensureWorkspace(owner.workspaceId), ensureWorkspace(outsider.workspaceId)]);
  projectId = (await createProject(owner, { name: "Launch", requestId: randomUUID() })).id;
});

afterAll(() => getDb().$disconnect());

async function start(ctx = owner) {
  const result = await startPhotoUpload(ctx, projectId);
  if (!result.ok) throw new Error(result.message);
  return result.upload.publicId;
}

it("saves one photo when the same upload is confirmed 10 times at once", async () => {
  const publicId = await start();
  const results = await Promise.all(
    Array.from({ length: 10 }, () => confirmPhoto(owner, { projectId, publicId })),
  );

  expect(results.every((result) => result.ok)).toBe(true);
  expect(await listPhotos(owner, projectId)).toHaveLength(1);
  expect(storage.deleteImage).not.toHaveBeenCalled();
});

it("never passes the photo limit when uploads race, and deletes the extra files", async () => {
  const ids = await Promise.all(Array.from({ length: PHOTO_LIMITS.perProject + 4 }, () => start()));
  const results = await Promise.all(ids.map((publicId) => confirmPhoto(owner, { projectId, publicId })));

  expect(results.filter((result) => result.ok)).toHaveLength(PHOTO_LIMITS.perProject);
  expect(await getDb().productPhoto.count({ where: { projectId } })).toBe(PHOTO_LIMITS.perProject);
  expect(storage.deleteImage).toHaveBeenCalledTimes(4);
  expect(await startPhotoUpload(owner, projectId)).toEqual({ ok: false, message: PHOTO_MESSAGES.limit });
});

it.each([
  ["another file type", { format: "gif" }, PHOTO_MESSAGES.type],
  ["a file over the size limit", { bytes: PHOTO_LIMITS.maxBytes + 1 }, PHOTO_MESSAGES.size],
  ["a tiny image", { width: 50 }, PHOTO_MESSAGES.dimensions],
])("rejects and deletes %s, whatever the browser claimed", async (_, change, message) => {
  storage.readImage.mockResolvedValue({ ...good, ...change });
  const publicId = await start();

  expect(await confirmPhoto(owner, { projectId, publicId })).toEqual({ ok: false, message });
  expect(storage.deleteImage).toHaveBeenCalledWith(publicId);
  expect(await listPhotos(owner, projectId)).toEqual([]);
});

it("saves nothing when the file never reached storage", async () => {
  storage.readImage.mockResolvedValue(null);
  expect((await confirmPhoto(owner, { projectId, publicId: await start() })).ok).toBe(false);
  expect(await listPhotos(owner, projectId)).toEqual([]);
});

it("keeps other workspaces out of every photo operation", async () => {
  const publicId = await start();
  await confirmPhoto(owner, { projectId, publicId });
  const [photo] = await listPhotos(owner, projectId);
  storage.readImage.mockClear();

  expect((await startPhotoUpload(outsider, projectId)).ok).toBe(false);
  expect((await confirmPhoto(outsider, { projectId, publicId })).ok).toBe(false);
  expect(storage.readImage).not.toHaveBeenCalled();
  expect(await listPhotos(outsider, projectId)).toEqual([]);
  expect(await removePhoto(outsider, photo.id)).toBe(false);
  expect(storage.deleteImage).not.toHaveBeenCalled();
});

it("rejects a photo for a project archived during the upload", async () => {
  const publicId = await start();
  await archiveProject(owner, projectId);

  expect((await confirmPhoto(owner, { projectId, publicId })).ok).toBe(false);
  expect(storage.deleteImage).toHaveBeenCalledWith(publicId);
});

it("keeps a saved file when its confirm is repeated after the project is archived", async () => {
  const publicId = await start();
  await confirmPhoto(owner, { projectId, publicId });
  await archiveProject(owner, projectId);

  expect((await confirmPhoto(owner, { projectId, publicId })).ok).toBe(false);
  expect(storage.deleteImage).not.toHaveBeenCalled();
});

it("lets the uploader or an admin remove a photo, but not another member", async () => {
  await confirmPhoto(owner, { projectId, publicId: await start() });
  const [photo] = await listPhotos(owner, projectId);

  expect(await removePhoto({ ...owner, userId: "user_teammate" }, photo.id)).toBe(false);
  expect(await removePhoto({ ...owner, userId: "user_admin", isAdmin: true }, photo.id)).toBe(true);
  expect(await listPhotos(owner, projectId)).toEqual([]);
});

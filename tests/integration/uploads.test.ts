import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { field, startService } from "../helpers/local-service";

/** The real actions, database and Cloudinary SDK. Only Clerk's session and Cloudinary's server are stand-ins. */
const session = vi.hoisted(() => ({ userId: "", orgId: "", isAdmin: false }));
vi.mock("@clerk/nextjs/server", () => ({
  auth: { protect: async () => ({ ...session, has: () => session.isAdmin }) },
}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/cache", () => ({ refresh: () => {} }));

const files = new Set<string>();
const image = { version: 7, format: "png", width: 1200, height: 1200, bytes: 5_000 };
const cloudinary = await startService(({ path, body }) => {
  const publicId = field(body, "public_id") ?? decodeURIComponent(path.split("/authenticated/")[1]?.split("?")[0] ?? "");
  if (path.endsWith("/destroy")) return { status: 200, json: { result: files.delete(publicId) ? "ok" : "not found" } };
  if (files.has(publicId)) return { status: 200, json: { public_id: publicId, ...image } };
  return { status: 404, json: { error: { message: `Resource not found - ${publicId}` } } };
});
vi.stubEnv("CLOUDINARY_URL", `cloudinary://key:secret@demo?upload_prefix=${cloudinary.url}`);
vi.stubEnv("CLOUDINARY_CLOUD_NAME", "demo");
vi.stubEnv("CLOUDINARY_API_KEY", "key");
vi.stubEnv("CLOUDINARY_API_SECRET", "secret");

const { confirmPhotoAction, removePhotoAction, startPhotoUploadAction } = await import("@/features/photos/actions");
const { renameProjectAction } = await import("@/features/projects/actions");
const { getDb } = await import("@/server/db/client");
const { removeAbandonedUploads } = await import("@/server/photos/photos");
const { createProject } = await import("@/server/projects/projects");
const { ensureWorkspace } = await import("@/server/workspaces/workspaces");

const db = getDb();
let projectId: string;

beforeEach(async () => {
  Object.assign(session, { userId: `user_${randomUUID()}`, orgId: `org_${randomUUID()}`, isAdmin: false });
  await ensureWorkspace(session.orgId);
  const owner = { workspaceId: session.orgId, userId: session.userId, isAdmin: false };
  projectId = (await createProject(owner, { requestId: randomUUID() })).id;
  files.clear();
  cloudinary.calls.length = 0;
});
afterAll(async () => {
  await cloudinary.stop();
  await db.$disconnect();
});

const madeUp = () => `adstudio/${session.orgId}/${projectId}/photos/${randomUUID()}`;

/** Asks for an address and puts a file there, like the browser does. */
async function upload() {
  const started = await startPhotoUploadAction(projectId);
  if (!started.ok) throw new Error(started.message);
  files.add(started.upload.publicId);
  return started.upload.publicId;
}

it("saves an uploaded photo with what Cloudinary says about the file", async () => {
  const publicId = await upload();
  expect(await confirmPhotoAction({ projectId, publicId })).toEqual({ ok: true });
  expect(await db.productPhoto.findUnique({ where: { publicId } })).toMatchObject({ ...image, version: "7", projectId });
});

it("doesn't use Cloudinary's Admin API, whose hourly limit all customers share", async () => {
  await confirmPhotoAction({ projectId, publicId: await upload() });
  expect(cloudinary.calls.length).toBeGreaterThan(0);
  expect(cloudinary.calls.filter(({ path }) => path.includes("/resources/"))).toEqual([]);
});

it("asks Cloudinary nothing about an address this app never gave out", async () => {
  expect((await confirmPhotoAction({ projectId, publicId: madeUp() })).ok).toBe(false);
  expect(cloudinary.calls).toEqual([]);
});

it("asks Cloudinary nothing for a teammate who isn't in the chat", async () => {
  session.userId = `user_${randomUUID()}`;
  expect((await confirmPhotoAction({ projectId, publicId: madeUp() })).ok).toBe(false);
  expect(cloudinary.calls).toEqual([]);
});

it("stops one person from confirming the same missing file without end", async () => {
  const started = await startPhotoUploadAction(projectId);
  if (!started.ok) throw new Error(started.message);
  const input = { projectId, publicId: started.upload.publicId };
  for (let round = 0; round < 10; round++) await Promise.all(Array.from({ length: 10 }, () => confirmPhotoAction(input)));
  expect(cloudinary.calls).toHaveLength(40);
});

it("limits renaming, which used to have no limit", async () => {
  const answers = [];
  for (let i = 0; i < 70; i++) answers.push(await renameProjectAction({ projectId, name: `Name ${i}` }));
  expect(answers.filter(({ ok }) => ok)).toHaveLength(60);
  expect((await db.project.findUniqueOrThrow({ where: { id: projectId } })).name).toBe("Name 59");
});

it("deletes a removed photo's file later when Cloudinary is down at that moment", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const publicId = await upload();
  await confirmPhotoAction({ projectId, publicId });
  const { id } = await db.productPhoto.findUniqueOrThrow({ where: { publicId } });

  const healthy = [...files];
  cloudinary.use(() => ({ status: 500, json: { error: { message: "down" } } }));
  expect(await removePhotoAction(id)).toEqual({ ok: true });

  const deleted: string[] = [];
  cloudinary.use(({ body }) => {
    deleted.push(field(body, "public_id")!);
    return { status: 200, json: { result: "ok" } };
  });
  await db.pendingUpload.updateMany({ where: { publicId }, data: { createdAt: new Date("2018-01-01") } });
  await removeAbandonedUploads(new Date("2018-01-03"));
  expect(deleted).toEqual(healthy);
});

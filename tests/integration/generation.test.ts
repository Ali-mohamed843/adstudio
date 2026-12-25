import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import type { WorkspaceContext } from "@/server/auth/session";
import type { ImageRequest } from "@/server/generation/image-provider";

const storage = vi.hoisted(() => ({
  loadImage: vi.fn(),
  saveImage: vi.fn(),
  deleteImage: vi.fn(),
  imageUrl: vi.fn(({ publicId }: { publicId: string }) => `https://example.test/${publicId}`),
}));
vi.mock("@/server/storage/images", () => storage);

const provider = vi.hoisted(() => vi.fn());
const getImageProvider = vi.hoisted(() => vi.fn());
vi.mock("@/server/generation/image-provider", async (original) => ({
  ...(await original<typeof import("@/server/generation/image-provider")>()),
  getImageProvider,
}));

const { getDb } = await import("@/server/db/client");
const { getCreditBalance } = await import("@/server/credits/credits");
const { ImageError } = await import("@/server/generation/image-provider");
const { failStuckJobs, listJobs, runJob, startGeneration } = await import("@/server/generation/jobs");
const { createProject } = await import("@/server/projects/projects");
const { ensureWorkspace } = await import("@/server/workspaces/workspaces");

const db = getDb();
const later = () => new Date(Date.now() + 10 * 60_000);
let owner: WorkspaceContext;
let projectId: string;
let photoId: string;

beforeEach(async () => {
  vi.resetAllMocks();
  storage.loadImage.mockResolvedValue(Buffer.from("photo"));
  storage.saveImage.mockResolvedValue({ version: "1", format: "png", width: 1024, height: 1024, bytes: 1 });
  storage.imageUrl.mockImplementation(({ publicId }) => `https://example.test/${publicId}`);
  provider.mockResolvedValue(Buffer.from("ad"));
  getImageProvider.mockReturnValue(provider);

  owner = { workspaceId: `org_${randomUUID()}`, userId: `user_${randomUUID()}`, isAdmin: true };
  await ensureWorkspace(owner.workspaceId);
  projectId = (await createProject(owner, { name: "Launch", requestId: randomUUID() })).id;
  const photo = await db.productPhoto.create({
    data: {
      projectId,
      workspaceId: owner.workspaceId,
      publicId: randomUUID(),
      version: "1",
      format: "png",
      width: 1000,
      height: 1000,
      bytes: 1,
      uploadedByUserId: owner.userId,
    },
  });
  photoId = photo.id;
  await getCreditBalance(owner); // 10 free credits
});
afterAll(() => db.$disconnect());

const request = (over = {}) => ({
  requestId: randomUUID(),
  projectId,
  photoId,
  scene: "On wet sand",
  format: "PORTRAIT" as const,
  count: 4,
  ...over,
});

async function start(over = {}, ctx = owner) {
  const result = await startGeneration(ctx, request(over));
  if (!result.ok) throw new Error(result.message);
  return result.jobId;
}
const balance = () => getCreditBalance(owner);
const statuses = async () => (await listJobs(owner, projectId)).flatMap((job) => job.ads.map((ad) => ad.status));

it("makes 4 ads for 4 credits", async () => {
  await runJob(await start());
  expect(await statuses()).toEqual(["READY", "READY", "READY", "READY"]);
  expect(await balance()).toBe(6);
  expect(provider.mock.calls[0][0] as ImageRequest).toMatchObject({ model: "draft", width: 1024, height: 1280 });
});

it("treats 10 presses of the same Generate as one job, one charge and one run", async () => {
  const requestId = randomUUID();
  const ids = await Promise.all(Array.from({ length: 10 }, () => start({ requestId })));
  await Promise.all(ids.map((id) => runJob(id)));

  expect(new Set(ids).size).toBe(1);
  expect(provider).toHaveBeenCalledTimes(4);
  expect(await balance()).toBe(6);
});

it("starts only what the balance covers when different requests race", async () => {
  const results = await Promise.all(Array.from({ length: 5 }, () => startGeneration(owner, request())));
  expect(results.filter((result) => result.ok)).toHaveLength(2);
  expect(await db.generationJob.count({ where: { projectId } })).toBe(2);
  expect(await balance()).toBe(2);
});

it("refunds only the image that failed, with a message for the user", async () => {
  provider.mockRejectedValueOnce(new ImageError("Reword it."));
  await runJob(await start());
  expect((await statuses()).sort()).toEqual(["FAILED", "READY", "READY", "READY"]);
  expect(await balance()).toBe(7);
  const ads = (await listJobs(owner, projectId))[0].ads;
  expect(ads.find((ad) => ad.status === "FAILED")?.failure).toBe("Reword it.");
});

it("refunds everything when the photo cannot be loaded, without calling the paid service", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  storage.loadImage.mockRejectedValue(new Error("secret detail"));
  await runJob(await start());
  expect(provider).not.toHaveBeenCalled();
  expect(await balance()).toBe(10);
  expect(JSON.stringify(await listJobs(owner, projectId))).not.toContain("secret detail");
});

it("refunds a job whose server stopped, once, and only after the longest run time", async () => {
  await start();
  await failStuckJobs(owner.workspaceId);
  expect(await balance()).toBe(6);
  await Promise.all([1, 2, 3].map(() => failStuckJobs(owner.workspaceId, later())));
  expect(await balance()).toBe(10);
});

it("keeps the refund and deletes the file when a result arrives after the job was given up", async () => {
  const jobId = await start({ count: 1 });
  provider.mockImplementationOnce(async () => {
    await failStuckJobs(owner.workspaceId, later());
    return Buffer.from("late");
  });
  await runJob(jobId);
  expect(await statuses()).toEqual(["FAILED"]);
  expect(await balance()).toBe(10);
  expect(storage.deleteImage).toHaveBeenCalledTimes(1);
});

it("takes no credits when the image service is not configured", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  getImageProvider.mockImplementation(() => {
    throw new Error("missing key");
  });
  expect(await startGeneration(owner, request())).toMatchObject({ ok: false });
  expect(await balance()).toBe(10);
});

it("does not let another workspace use or see the project", async () => {
  const outsider = { workspaceId: `org_${randomUUID()}`, userId: `user_${randomUUID()}`, isAdmin: true };
  await ensureWorkspace(outsider.workspaceId);
  await start();
  expect(await startGeneration(outsider, request())).toMatchObject({ ok: false });
  expect(await listJobs(outsider, projectId)).toEqual([]);
});

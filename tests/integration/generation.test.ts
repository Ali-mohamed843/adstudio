import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { EMPTY_HEADLINE } from "@/config/headline";
import type { WorkspaceContext } from "@/server/auth/session";
import type { ImageRequest } from "@/server/generation/image-provider";

const storage = vi.hoisted(() => ({
  loadImage: vi.fn(),
  loadPaddedImage: vi.fn(),
  saveImage: vi.fn(),
  deleteImage: vi.fn(),
  croppedUrl: vi.fn(),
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
const { getCreditBalance, startPeriod } = await import("@/server/credits/credits");
const { ImageError } = await import("@/server/generation/image-provider");
const { failStuckJobs, runJob, startEdit, startExtend, startGeneration } = await import("@/server/generation/jobs");
const { getStudio, listKeptPhotos } = await import("@/server/generation/versions");
const { getTimeline } = await import("@/server/chat/timeline");
const { listCreditHistory } = await import("@/server/credits/history");
const { getExport, saveHeadline } = await import("@/server/headlines/headlines");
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
  storage.loadPaddedImage.mockResolvedValue(Buffer.from("padded"));
  storage.saveImage.mockResolvedValue({ version: "1", format: "png", width: 1024, height: 1024, bytes: 1 });
  storage.imageUrl.mockImplementation(({ publicId }) => `https://example.test/${publicId}`);
  storage.croppedUrl.mockImplementation(({ publicId }, { width }) => `https://example.test/${publicId}/${width}`);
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
  // 10 credits in place of this month's free ones, so these tests don't depend on the free plan.
  const period = `free:${new Date().toISOString().slice(0, 7)}`;
  await db.$transaction((tx) => startPeriod(tx, { workspaceId: owner.workspaceId, period, credits: 10 }));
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

/** The requests for new photos in a chat, newest first. */
async function listJobs(ctx: WorkspaceContext, id: string) {
  const { items } = await getTimeline(ctx, id, 100);
  return items
    .flatMap((item) => (item.type === "shoot" && item.kind === "GENERATE" ? [{ ads: item.shots }] : []))
    .reverse();
}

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

it("tries a failed photo again once, however many people press the button", async () => {
  provider.mockRejectedValueOnce(new ImageError("Reword it."));
  await runJob(await start({ count: 1 }));
  const [failed] = (await listJobs(owner, projectId))[0].ads;
  expect(failed.retried).toBe(false);

  // The button sends the failed photo's own id as the request id.
  await Promise.all(Array.from({ length: 5 }, async () => runJob(await start({ requestId: failed.id, count: 1 }))));
  const [retry, first] = await listJobs(owner, projectId);
  expect(first.ads[0].retried).toBe(true);
  expect(retry.ads.map((ad) => ad.status)).toEqual(["READY"]);
  expect(await balance()).toBe(9);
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

it("keeps teammates outside the chat from using it or reading its words in the history", async () => {
  await runJob(await start({ scene: "Secret launch", count: 1 }));
  const [ad] = (await listJobs(owner, projectId))[0].ads;
  const teammate = { ...owner, userId: `user_${randomUUID()}`, isAdmin: false };

  expect(await startGeneration(teammate, request())).toMatchObject({ ok: false });
  expect(await startEdit(teammate, { requestId: randomUUID(), versionId: ad.id, instruction: "warmer" })).toMatchObject({ ok: false });
  expect((await listKeptPhotos(teammate)).total).toBe(0);
  expect(await getExport(teammate, { projectId, versionId: ad.id })).toBeNull();
  const { lines } = await listCreditHistory(teammate);
  expect(lines.find((line) => line.amount === -1)).toMatchObject({ what: "1 image", detail: null });
  expect(JSON.stringify(await listCreditHistory(owner))).toContain("Secret launch");
});

it("pages through kept photos once, and filters them by person", async () => {
  await runJob(await start());
  const first = await listKeptPhotos(owner, { projectId }, 3);
  const second = await listKeptPhotos(owner, { projectId, before: first.next! }, 3);
  expect([first.photos.length, second.photos.length, second.next]).toEqual([3, 1, null]);
  expect(new Set([...first.photos, ...second.photos].map((photo) => photo.id)).size).toBe(4);
  expect((await listKeptPhotos(owner, { userId: "user_someone" })).total).toBe(0);
});

async function firstAd() {
  await runJob(await start({ count: 1 }));
  return (await listJobs(owner, projectId))[0].ads[0].id;
}
async function edit(versionId: string, instruction: string, requestId = randomUUID()) {
  const result = await startEdit(owner, { requestId, versionId, instruction });
  if (!result.ok) throw new Error(result.message);
  await runJob(result.jobId);
  return result.versionId;
}

it("keeps every version, and branches when someone goes back to the first", async () => {
  const v1 = await firstAd();
  const v2 = await edit(v1, "warmer");
  const v3 = await edit(v2, "closer");
  const v4 = await edit(v3, "add shells");
  const v5 = await edit(v1, "night");

  const deep = await getStudio(owner, { projectId, versionId: v4 });
  expect(deep?.path.map((v) => v.id)).toEqual([v1, v2, v3, v4]);
  const branch = await getStudio(owner, { projectId, versionId: v5 });
  expect(branch?.path.map((v) => v.id)).toEqual([v1, v5]);
  expect(branch?.versions.map((v) => v.id)).toEqual([v1, v2, v3, v4, v5]);
  const kept = await listKeptPhotos(owner, { projectId });
  expect(kept.photos.map((photo) => photo.id)).toEqual([v5, v4, v3, v2, v1]);
  expect(kept.total).toBe(5);
  expect(await balance()).toBe(5);
});

it("edits with the detailed model, from the chosen version, with the product photo as reference", async () => {
  const v1 = await firstAd();
  storage.loadImage.mockImplementation(async ({ publicId }) => Buffer.from(publicId));
  await edit(v1, "warmer");
  const sent = provider.mock.lastCall![0] as ImageRequest;
  expect(sent.model).toBe("detail");
  expect(sent.images).toHaveLength(2);
  expect(sent.images[0].toString()).toContain(v1);
  expect(sent.prompt).toContain("warmer");
});

it("still edits after the product photo was removed", async () => {
  const v1 = await firstAd();
  await db.productPhoto.delete({ where: { id: photoId } });
  await edit(v1, "warmer");
  expect((provider.mock.lastCall![0] as ImageRequest).images).toHaveLength(1);
});

it("makes one version when the same message is sent 5 times", async () => {
  const v1 = await firstAd();
  const requestId = randomUUID();
  const ids = await Promise.all(Array.from({ length: 5 }, () => edit(v1, "warmer", requestId)));
  expect(new Set(ids).size).toBe(1);
  expect(await balance()).toBe(8);
});

it("refuses to edit an unfinished ad or another workspace's ad", async () => {
  await start({ count: 1 });
  const pending = (await listJobs(owner, projectId))[0].ads[0].id;
  const input = { requestId: randomUUID(), versionId: pending, instruction: "warmer" };
  expect(await startEdit(owner, input)).toMatchObject({ ok: false });

  const v1 = await firstAd();
  const outsider = { workspaceId: `org_${randomUUID()}`, userId: "user_outsider", isAdmin: true };
  await ensureWorkspace(outsider.workspaceId);
  expect(await startEdit(outsider, { ...input, versionId: v1 })).toMatchObject({ ok: false });
  expect(await getStudio(outsider, { projectId, versionId: v1 })).toBeNull();
});

it("extends an ad to another format once, as a new version", async () => {
  const v1 = await firstAd();
  const input = { requestId: randomUUID(), versionId: v1, format: "LANDSCAPE" as const };
  const results = await Promise.all([startExtend(owner, input), startExtend(owner, input)]);
  expect(results[1]).toEqual(results[0]);
  if (!results[0].ok) throw new Error(results[0].message);
  await runJob(results[0].jobId);

  expect(provider.mock.lastCall![0]).toMatchObject({
    model: "detail",
    width: 1536,
    height: 864,
    images: [Buffer.from("padded")],
    fillTransparent: true,
  });
  expect(storage.loadPaddedImage.mock.lastCall![1]).toEqual({ width: 1536, height: 864 });
  const studio = await getStudio(owner, { projectId, versionId: results[0].versionId });
  expect(studio?.selected).toMatchObject({ parentId: v1, format: "LANDSCAPE", status: "READY" });
  expect(await balance()).toBe(8);
});

it("doesn't charge for extending to the format an ad already has", async () => {
  const v1 = await firstAd();
  const input = { requestId: randomUUID(), versionId: v1, format: "PORTRAIT" as const };
  expect(await startExtend(owner, input)).toMatchObject({ ok: false });
  expect(await balance()).toBe(9);
});

it("saves a headline for its own workspace only", async () => {
  const v1 = await firstAd();
  const headline = { ...EMPTY_HEADLINE, text: "Summer, bottled" };
  const outsider = { workspaceId: `org_${randomUUID()}`, userId: "user_outsider", isAdmin: true };
  expect(await saveHeadline(outsider, v1, headline)).toBe(false);
  expect(await getExport(outsider, { projectId, versionId: v1 })).toBeNull();

  expect(await saveHeadline(owner, v1, headline)).toBe(true);
  expect((await getExport(owner, { projectId, versionId: v1 }))?.headline).toEqual(headline);
});

it("opens with an empty headline when the saved one can't be read", async () => {
  const v1 = await firstAd();
  await db.adHeadline.create({ data: { versionId: v1, content: { old: true }, updatedByUserId: "user" } });
  expect((await getExport(owner, { projectId, versionId: v1 }))?.headline).toEqual(EMPTY_HEADLINE);
});

it("shoots with a lamp, remembers its light and shows it in the chat", async () => {
  const light = { x: -0.7, y: 0.3, color: 2, power: 0.9 };
  const started = await startGeneration(owner, request({ light, count: 1 }));
  if (!started.ok) throw new Error(started.message);
  await runJob(started.jobId);
  const sent = provider.mock.calls[0][0] as ImageRequest;
  expect(sent.prompt).toContain("The left side of the product is brightly lit");
  const shoot = (await getTimeline(owner, projectId, 20)).items.find((item) => item.type === "shoot");
  expect(shoot).toMatchObject({ text: "On wet sand", light });
});

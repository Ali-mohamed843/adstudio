import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { PLANS } from "@/config/plans";
import type { WorkspaceContext } from "@/server/auth/session";

/**
 * Servers that stop in the middle of a photo. Storage is a small in-memory shelf that keeps
 * and deletes files like the real one, so a test can see whether a photo's file still exists.
 */
const session = vi.hoisted(() => ({ userId: "", orgId: "" }));
vi.mock("@clerk/nextjs/server", () => ({ auth: { protect: async () => ({ ...session, has: () => false }) } }));

const afterResponse = vi.hoisted(() => [] as (() => Promise<unknown>)[]);
vi.mock("next/server", () => ({
  connection: async () => {},
  after: (work: () => Promise<unknown>) => void afterResponse.push(work),
}));

const shelf = vi.hoisted(() => new Map<string, string>());
vi.mock("@/server/storage/images", () => ({
  loadImage: async () => Buffer.from("product"),
  imageUrl: ({ publicId }: { publicId: string }) => publicId,
  saveImage: async (publicId: string, data: Buffer) => {
    if (!shelf.has(publicId)) shelf.set(publicId, data.toString()); // Never overwrites.
    return { version: "1", format: "png", width: 1, height: 1, bytes: 1 };
  },
  deleteImage: async (publicId: string) => (shelf.delete(publicId), true),
}));

const provider = vi.hoisted(() => vi.fn());
vi.mock("@/server/generation/image-provider", async (original) => ({
  ...(await original<typeof import("@/server/generation/image-provider")>()),
  getImageProvider: () => provider,
}));

const { GET } = await import("@/app/api/pulse/route");
const { getCreditBalance } = await import("@/server/credits/credits");
const { getDb } = await import("@/server/db/client");
const { runJob, startGeneration } = await import("@/server/generation/jobs");
const { createProject } = await import("@/server/projects/projects");
const { ensureWorkspace } = await import("@/server/workspaces/workspaces");

const FREE = PLANS.free.monthlyCredits;
const db = getDb();
let ctx: WorkspaceContext;
let projectId: string;

beforeEach(async () => {
  provider.mockReset();
  shelf.clear();
  afterResponse.length = 0;
  ctx = { workspaceId: `org_${randomUUID()}`, userId: `user_${randomUUID()}`, isAdmin: true };
  Object.assign(session, { userId: ctx.userId, orgId: ctx.workspaceId });
  await ensureWorkspace(ctx.workspaceId);
  projectId = (await createProject(ctx, { requestId: randomUUID() })).id;
});
afterAll(() => db.$disconnect());

async function start(count = 1) {
  const photo = await db.productPhoto.create({
    data: {
      projectId, workspaceId: ctx.workspaceId, publicId: randomUUID(), version: "1", format: "png",
      width: 900, height: 900, bytes: 1, uploadedByUserId: ctx.userId,
    },
  });
  const input = { requestId: randomUUID(), projectId, photoId: photo.id, scene: "Sand", format: "SQUARE" as const, count };
  const started = await startGeneration(ctx, input);
  if (!started.ok) throw new Error(started.message);
  return started.jobId;
}

/** Lets time pass for one job: every moment stored with it moves back by this many minutes. */
async function age(jobId: string, minutes: number) {
  const columns = await db.$queryRaw<{ name: string }[]>`
    SELECT column_name AS "name" FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'GenerationJob' AND data_type = 'timestamp with time zone'`;
  const moved = columns.map(({ name }) => `"${name}" = "${name}" - interval '${minutes} minutes'`);
  await db.$executeRawUnsafe(`UPDATE "GenerationJob" SET ${moved.join(", ")} WHERE "id" = '${jobId}'`);
}

/** An open chat asks for news. What the server does after answering is done too. */
async function someoneWatches() {
  await GET(new Request(`https://app.test/api/pulse?chat=${projectId}`));
  await Promise.all(afterResponse.splice(0).map((work) => work()));
}
const photos = () => db.adVersion.findMany({ where: { projectId }, orderBy: { index: "asc" } });
const hangs = () => new Promise<Buffer>(() => {});

it("makes the photo after all when the first server stopped, without a second charge", async () => {
  provider.mockImplementationOnce(hangs).mockResolvedValue(Buffer.from("second try"));
  const jobId = await start();
  void runJob(jobId); // This server never comes back.
  await vi.waitFor(() => expect(provider).toHaveBeenCalledTimes(1));
  await age(jobId, 2);

  await someoneWatches();
  const [photo] = await photos();
  expect(photo.status).toBe("READY");
  expect(shelf.get(photo.publicId!)).toBe("second try");
  expect(await getCreditBalance(ctx)).toBe(FREE - 1);
});

it("starts a photo whose server stopped before it even began", async () => {
  provider.mockResolvedValue(Buffer.from("made"));
  await age(await start(), 2);
  await someoneWatches();
  expect((await photos())[0].status).toBe("READY");
});

it("leaves a job alone while its server is working", async () => {
  provider.mockImplementation(hangs);
  const jobId = await start();
  void runJob(jobId);
  await vi.waitFor(() => expect(provider).toHaveBeenCalledTimes(1));
  await Promise.all([someoneWatches(), someoneWatches(), runJob(jobId)]);
  expect(provider).toHaveBeenCalledTimes(1);
});

it("lets only one server take over, however many people are watching", async () => {
  provider.mockImplementationOnce(hangs).mockResolvedValue(Buffer.from("made"));
  const jobId = await start();
  void runJob(jobId);
  await vi.waitFor(() => expect(provider).toHaveBeenCalledTimes(1));
  await age(jobId, 2);
  await Promise.all(Array.from({ length: 8 }, someoneWatches));
  expect(provider).toHaveBeenCalledTimes(2);
});

it("only makes the photos that are missing", async () => {
  provider.mockResolvedValueOnce(Buffer.from("first")).mockImplementationOnce(hangs);
  const jobId = await start(2);
  void runJob(jobId);
  await vi.waitFor(async () => expect((await photos()).filter((p) => p.status === "READY")).toHaveLength(1));
  await age(jobId, 2);

  provider.mockResolvedValue(Buffer.from("rest"));
  await someoneWatches();
  expect((await photos()).map((photo) => shelf.get(photo.publicId!)).sort()).toEqual(["first", "rest"]);
  expect(provider).toHaveBeenCalledTimes(3);
});

it("keeps the finished photo when the first server wakes up later with its own", async () => {
  let wakeUp!: (data: Buffer) => void;
  provider.mockImplementationOnce(() => new Promise((resolve) => (wakeUp = resolve)));
  provider.mockResolvedValue(Buffer.from("second try"));
  const jobId = await start();
  const sleeping = runJob(jobId);
  await vi.waitFor(() => expect(provider).toHaveBeenCalledTimes(1));
  await age(jobId, 2);
  await someoneWatches();

  wakeUp(Buffer.from("late"));
  await sleeping;
  const [photo] = await photos();
  expect(photo.status).toBe("READY");
  expect([...shelf.values()]).toEqual(["second try"]); // The late file is gone, the shown one stays.
  expect(shelf.has(photo.publicId!)).toBe(true);
  expect(await getCreditBalance(ctx)).toBe(FREE - 1);
});

it("gives the image back after the second server stopped too, once", async () => {
  provider.mockImplementation(hangs);
  const jobId = await start();
  void runJob(jobId);
  await vi.waitFor(() => expect(provider).toHaveBeenCalledTimes(1));
  await age(jobId, 2);
  await GET(new Request(`https://app.test/api/pulse?chat=${projectId}`));
  void Promise.all(afterResponse.splice(0).map((work) => work())); // Hangs as well.
  await vi.waitFor(() => expect(provider).toHaveBeenCalledTimes(2));
  await age(jobId, 2);

  await Promise.all(Array.from({ length: 5 }, someoneWatches));
  expect(provider).toHaveBeenCalledTimes(2);
  expect((await photos())[0].status).toBe("FAILED");
  expect(await getCreditBalance(ctx)).toBe(FREE);
});

it("gives the image back instead of surprising people with a photo from long ago", async () => {
  provider.mockResolvedValue(Buffer.from("too late"));
  await age(await start(), 60);
  await someoneWatches();
  expect(provider).not.toHaveBeenCalled();
  expect((await photos())[0].status).toBe("FAILED");
  expect(await getCreditBalance(ctx)).toBe(FREE);
});

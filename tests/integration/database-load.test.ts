import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { WorkspaceContext } from "@/server/auth/session";
import { rowsOf, statementsOf, type Statement } from "../helpers/watch-queries";

/** What the busiest screens cost the database, counted in statements and rows. */
const session = vi.hoisted(() => ({ userId: "", orgId: "", isAdmin: false }));
vi.mock("@clerk/nextjs/server", () => ({
  auth: { protect: async () => ({ ...session, has: () => session.isAdmin }) },
}));
vi.mock("next/server", () => ({ connection: async () => {}, after: () => {} }));
vi.stubEnv("CLOUDINARY_CLOUD_NAME", "demo");
vi.stubEnv("CLOUDINARY_API_KEY", "key");
vi.stubEnv("CLOUDINARY_API_SECRET", "secret");

const { GET } = await import("@/app/api/pulse/route");
const { postMessage } = await import("@/server/chat/messages");
const { getDb } = await import("@/server/db/client");
const { listKeptPhotos, listPhotographers } = await import("@/server/generation/versions");
const { createProject, listProjects } = await import("@/server/projects/projects");
const { ensureWorkspace } = await import("@/server/workspaces/workspaces");

const db = getDb();
const CHATS = 6;
const MESSAGES = 200;
const JOBS = 40;
const PHOTOGRAPHERS = ["user_ana", "user_ben", "user_cem"];
let ctx: WorkspaceContext;
let chats: string[];

/** Fills a chat with a long history, in time order, the way months of use would. */
async function fill(workspaceId: string, projectId: string, jobs = JOBS) {
  const texts = Array.from({ length: MESSAGES }, (_, i) => ({
    projectId, workspaceId, userId: "user_ana", requestId: randomUUID(), body: `message ${i}`,
  }));
  await db.chatMessage.createMany({ data: texts });
  const made = await db.generationJob.createManyAndReturn({
    data: Array.from({ length: jobs }, (_, i) => ({
      projectId, workspaceId, requestId: randomUUID(), prompt: `scene ${i}`, format: "SQUARE" as const,
      status: "DONE" as const, createdByUserId: PHOTOGRAPHERS[i % PHOTOGRAPHERS.length],
    })),
    select: { id: true },
  });
  await db.adVersion.createMany({
    data: made.flatMap(({ id: jobId }) =>
      [0, 1].map((index) => ({
        jobId, index, projectId, workspaceId, status: "READY" as const, publicId: `${jobId}/${index}`, version: "1",
      })),
    ),
  });
}

beforeAll(async () => {
  ctx = { workspaceId: `org_${randomUUID()}`, userId: "user_ana", isAdmin: false };
  Object.assign(session, { userId: ctx.userId, orgId: ctx.workspaceId, isAdmin: false });
  await ensureWorkspace(ctx.workspaceId);
  chats = [];
  for (let i = 0; i < CHATS; i++) {
    const { id } = await createProject(ctx, { name: `Chat ${i}`, requestId: randomUUID() });
    await fill(ctx.workspaceId, id);
    chats.push(id);
  }
}, 60_000);
afterAll(() => db.$disconnect());

async function pulse(chat?: string) {
  const answer = await GET(new Request(`https://app.test/api/pulse${chat ? `?chat=${chat}` : ""}`));
  return ((await answer.json()) as { pulse: string | null }).pulse;
}

it("lists chats without loading their whole history, and still shows the newest of everything", async () => {
  let page!: Awaited<ReturnType<typeof listProjects>>;
  const statements = await statementsOf(async () => (page = await listProjects(ctx)));

  // The history holds 1,200 messages, 240 requests and 480 photos.
  expect(rowsOf(statements)).toBeLessThan(CHATS * 10);

  await postMessage(ctx, { projectId: chats[2], requestId: randomUUID(), text: "the very last word" });
  page = await listProjects(ctx);
  expect(page.projects[0]).toMatchObject({
    id: chats[2],
    photoCount: JOBS * 2,
    last: { userId: ctx.userId, text: "the very last word" },
  });
  const newest = await db.adVersion.findMany({ where: { projectId: chats[2] }, orderBy: { id: "desc" }, take: 3 });
  expect(page.projects[0].pictures).toHaveLength(3);
  newest.forEach(({ publicId }, i) => expect(page.projects[0].pictures[i]).toContain(publicId));
  // Its newest entry is a request for photos, not a message.
  expect(page.projects.find((chat) => chat.id === chats[1])?.last?.text).toBe(`scene ${JOBS - 1}`);
});

it("names everyone who made photos, one row per person", async () => {
  let people: string[] = [];
  const statements = await statementsOf(async () => (people = await listPhotographers(ctx)));
  expect(people.sort()).toEqual(PHOTOGRAPHERS);
  expect(rowsOf(statements)).toBe(PHOTOGRAPHERS.length);
});

it("asks for news with at most three small reads and writes nothing", async () => {
  await pulse(chats[0]); // The first request of a server may set things up.
  const statements = await statementsOf(() => pulse(chats[0]));
  expect(statements.length).toBeLessThanOrEqual(3);
  expect(statements.filter(({ text }) => !/^\s*SELECT/i.test(text))).toEqual([]);
});

it("reloads an open chat for its own news only, while the list hears about every chat", async () => {
  const [open, list] = [await pulse(chats[0]), await pulse()];

  await postMessage(ctx, { projectId: chats[3], requestId: randomUUID(), text: "somewhere else" });
  expect(await pulse(chats[0])).toBe(open);
  expect(await pulse()).not.toBe(list);

  await postMessage(ctx, { projectId: chats[0], requestId: randomUUID(), text: "right here" });
  expect(await pulse(chats[0])).not.toBe(open);
});

it("notices each photo that finishes in the open chat", async () => {
  const job = await db.generationJob.create({
    data: {
      projectId: chats[0], workspaceId: ctx.workspaceId, requestId: randomUUID(), prompt: "x", format: "SQUARE",
      createdByUserId: ctx.userId, status: "RUNNING",
      versions: { create: [0, 1].map((index) => ({ index, projectId: chats[0], workspaceId: ctx.workspaceId })) },
    },
    include: { versions: true },
  });
  const answers = [await pulse(chats[0])];
  for (const { id } of job.versions) {
    await db.adVersion.update({ where: { id }, data: { status: "READY", publicId: id, version: "1" } });
    answers.push(await pulse(chats[0]));
  }
  expect(new Set(answers).size).toBe(3);
  await db.generationJob.update({ where: { id: job.id }, data: { status: "DONE" } });
});

type Plan = { "Rows Removed by Filter"?: number; "Actual Loops": number; Plans?: Plan[] };
const skipped = (plan: Plan): number =>
  (plan["Rows Removed by Filter"] ?? 0) * plan["Actual Loops"] + (plan.Plans ?? []).reduce((sum, p) => sum + skipped(p), 0);

it("finds a team's photos without reading past the photos of other teams", async () => {
  // Another team makes far more photos, all of them newer.
  const other = { workspaceId: `org_${randomUUID()}`, userId: "user_dee", isAdmin: false };
  await ensureWorkspace(other.workspaceId);
  const { id } = await createProject(other, { requestId: randomUUID() });
  await fill(other.workspaceId, id, 6_000);
  await db.$executeRaw`ANALYZE "AdVersion", "GenerationJob", "Project", "ProjectMember"`;

  let shown = 0;
  // An admin sees every chat, so there is no list of memberships that could narrow the search.
  const admin = { ...ctx, isAdmin: true };
  const statements = await statementsOf(async () => (shown = (await listKeptPhotos(admin)).photos.length));
  expect(shown).toBe(40);
  const list = statements.find(({ text }) => /"AdVersion"/.test(text) && /ORDER BY/.test(text)) as Statement;
  const [row] = await db.$queryRawUnsafe<{ "QUERY PLAN": { Plan: Plan }[] }[]>(
    `EXPLAIN (ANALYZE, FORMAT JSON) ${list.text}`,
    ...list.values,
  );
  expect(skipped(row["QUERY PLAN"][0].Plan)).toBeLessThan(1_000);
}, 60_000);

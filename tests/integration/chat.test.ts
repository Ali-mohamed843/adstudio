import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkspaceContext } from "@/server/auth/session";

const people = vi.hoisted(() => ({
  listTeam: vi.fn(),
  isInTeam: vi.fn(),
  getVerifiedEmails: vi.fn(),
  inviteToTeam: vi.fn(),
}));
vi.mock("@/server/auth/members", () => people);

const { getDb } = await import("@/server/db/client");
const { createProject, getProject, getPulse, listProjects } = await import("@/server/projects/projects");
const { acceptInvites, addMember, getInvites, inviteByEmail, listMemberIds, listPeople, removeMember } = await import(
  "@/server/chat/members"
);
const { postMessage } = await import("@/server/chat/messages");
const { getTimeline } = await import("@/server/chat/timeline");
const { ensureWorkspace } = await import("@/server/workspaces/workspaces");

const db = getDb();
let mona: WorkspaceContext;
let karim: WorkspaceContext;
let outsider: WorkspaceContext;
let projectId: string;

beforeEach(async () => {
  vi.resetAllMocks();
  people.isInTeam.mockResolvedValue(true);
  people.inviteToTeam.mockResolvedValue("sent");
  const workspaceId = `org_${randomUUID()}`;
  mona = { workspaceId, userId: "user_mona", isAdmin: false };
  karim = { workspaceId, userId: "user_karim", isAdmin: false };
  outsider = { workspaceId: `org_${randomUUID()}`, userId: "user_outsider", isAdmin: true };
  await Promise.all([ensureWorkspace(workspaceId), ensureWorkspace(outsider.workspaceId)]);
  projectId = (await createProject(mona, { requestId: randomUUID() })).id;
});
afterAll(() => db.$disconnect());

const times = <T>(count: number, run: () => Promise<T>) => Promise.all(Array.from({ length: count }, run));
const add = (ctx: WorkspaceContext, who: WorkspaceContext) => addMember(ctx, { projectId, userId: who.userId });
const events = async () =>
  (await getTimeline({ ...mona, isAdmin: true }, projectId, 100)).items.flatMap((item) =>
    item.type === "event" ? [`${item.userId} ${item.kind} ${item.subjectUserId}`] : [],
  );
const say = (ctx: WorkspaceContext, text: string, requestId = randomUUID()) =>
  postMessage(ctx, { projectId, requestId, text });

describe("members", () => {
  it("lets a teammate in once, even when 10 people add them at once", async () => {
    expect(await getProject(karim, projectId)).toBeNull();
    const results = await times(10, () => add(mona, karim));

    expect(results.every((result) => result.ok)).toBe(true);
    expect(await getProject(karim, projectId)).toMatchObject({ id: projectId });
    expect(await events()).toEqual(["user_mona ADDED user_mona", "user_mona ADDED user_karim"]);
  });

  it("refuses someone who isn't on the team, and anyone who isn't in the chat", async () => {
    people.isInTeam.mockResolvedValue(false);
    expect((await add(mona, outsider)).ok).toBe(false);
    people.isInTeam.mockResolvedValue(true);
    expect((await add(karim, karim)).ok).toBe(false);
    expect((await add(outsider, outsider)).ok).toBe(false);
    expect(await listMemberIds(mona, projectId)).toEqual([mona.userId]);
  });

  it("lets people leave, but only the creator or an admin remove others", async () => {
    await add(mona, karim);
    expect((await removeMember(karim, { projectId, userId: mona.userId })).ok).toBe(false);
    expect(await removeMember(karim, { projectId, userId: karim.userId })).toEqual({ ok: true });
    expect(await getProject(karim, projectId)).toBeNull();

    await add(mona, karim);
    expect(await removeMember(mona, { projectId, userId: karim.userId })).toEqual({ ok: true });
    expect(await getProject(karim, projectId)).toBeNull();
  });

  it("keeps one person in the chat when everyone leaves at the same moment", async () => {
    await add(mona, karim);
    const results = await Promise.all(
      [mona, karim].map((ctx) => removeMember(ctx, { projectId, userId: ctx.userId })),
    );
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(await db.projectMember.count({ where: { projectId } })).toBe(1);
  });

  it("lists the team and marks who is in, including someone who left the team", async () => {
    await add(mona, karim);
    people.listTeam.mockResolvedValue([
      { userId: mona.userId, name: "Mona", isAdmin: true },
      { userId: "user_sara", name: "Sara", isAdmin: false },
    ]);
    expect((await listPeople(mona, projectId)).map((p) => [p.userId, p.role, p.inChat])).toEqual([
      [mona.userId, "Admin", true],
      ["user_sara", "Member", false],
      [karim.userId, "No longer on the team", true],
    ]);
  });
});

describe("messages", () => {
  it("stores a message once when it is sent 10 times, and names the chat after it", async () => {
    const requestId = randomUUID();
    await times(10, () => say(mona, "Can we see it on a beach?", requestId));

    const { items } = await getTimeline(mona, projectId, 100);
    expect(items.filter((item) => item.type === "text")).toHaveLength(1);
    const [chat] = (await listProjects(mona)).projects;
    expect(chat).toMatchObject({
      name: "Can we see it on a beach?",
      last: { userId: mona.userId, text: "Can we see it on a beach?" },
    });
  });

  it("keeps people outside the chat from reading or writing", async () => {
    await say(mona, "Secret launch");
    for (const stranger of [karim, outsider]) {
      expect((await say(stranger, "Hello")).ok).toBe(false);
      expect((await getTimeline(stranger, projectId, 100)).items).toEqual([]);
    }
  });

  it("shows the newest messages in order and tells when there are earlier ones", async () => {
    for (const text of ["one", "two", "three"]) await say(mona, text);
    const { items, hasEarlier } = await getTimeline(mona, projectId, 2);
    expect(items.map((item) => item.type === "text" && item.text)).toEqual(["two", "three"]);
    expect(hasEarlier).toBe(true);
    expect((await getTimeline(mona, projectId, 100)).hasEarlier).toBe(false);
  });

  it("moves the chat to the top and changes the pulse", async () => {
    const other = await createProject(mona, { name: "Other", requestId: randomUUID() });
    expect((await listProjects(mona)).projects[0].id).toBe(other.id);
    const before = await getPulse(mona, projectId);
    expect(await getPulse(mona, projectId)).toBe(before);

    await say(mona, "Back here");
    expect(await getPulse(mona, projectId)).not.toBe(before);
    expect((await listProjects(mona)).projects[0].id).toBe(projectId);
  });
});

describe("email invites", () => {
  const invite = (ctx: WorkspaceContext, email = "New@Example.com") =>
    inviteByEmail(ctx, { projectId, email, redirectUrl: "https://example.test/join" });
  const admin = () => ({ ...mona, isAdmin: true });

  it("puts the invited person into the chat once, on their first visits", async () => {
    expect(await invite(admin())).toEqual({ ok: true });
    expect((await getInvites(mona, projectId)).emails).toEqual(["new@example.com"]);

    people.getVerifiedEmails.mockResolvedValue(["new@example.com"]);
    await times(5, () => acceptInvites(karim));
    expect(await getProject(karim, projectId)).toMatchObject({ id: projectId });
    expect((await events()).filter((line) => line.endsWith(karim.userId))).toEqual(["user_mona ADDED user_karim"]);
    expect((await getInvites(mona, projectId)).emails).toEqual([]);
  });

  it("gives nothing to someone with another address or in another workspace", async () => {
    await invite(admin());
    people.getVerifiedEmails.mockResolvedValue(["someone@else.com"]);
    await acceptInvites(karim);
    people.getVerifiedEmails.mockResolvedValue(["new@example.com"]);
    await acceptInvites(outsider);
    expect(await db.projectMember.count({ where: { projectId } })).toBe(1);
  });

  it("is for admins only, because it takes a paid place", async () => {
    expect((await invite(mona)).ok).toBe(false);
    expect(people.inviteToTeam).not.toHaveBeenCalled();
  });

  it("forgets the address when the invite can't be sent, but not one that is still open", async () => {
    people.inviteToTeam.mockResolvedValue("full");
    expect((await invite(admin())).ok).toBe(false);
    expect((await getInvites(mona, projectId)).emails).toEqual([]);

    people.inviteToTeam.mockResolvedValue("sent");
    await invite(admin());
    people.inviteToTeam.mockResolvedValue("failed");
    expect((await invite(admin())).ok).toBe(false);
    expect((await getInvites(mona, projectId)).emails).toEqual(["new@example.com"]);
  });
});

import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import type { WorkspaceContext } from "@/server/auth/session";

const clerk = vi.hoisted(() => ({
  listTeam: vi.fn(),
  listTeamInvites: vi.fn(),
  inviteToTeam: vi.fn(),
  removeFromTeam: vi.fn(),
  revokeTeamInvite: vi.fn(),
  setTeamRole: vi.fn(),
}));
vi.mock("@/server/auth/members", () => clerk);

const { getDb } = await import("@/server/db/client");
const { createProject } = await import("@/server/projects/projects");
const { cancelInvite, changeRole, inviteTeammate, removeTeammate, resendInvite } = await import("@/server/team/team");
const { ensureWorkspace } = await import("@/server/workspaces/workspaces");

const db = getDb();
const redirectUrl = "http://localhost/join";
let admin: WorkspaceContext;

beforeEach(async () => {
  vi.resetAllMocks();
  clerk.inviteToTeam.mockResolvedValue("sent");
  clerk.revokeTeamInvite.mockResolvedValue(true);
  clerk.setTeamRole.mockResolvedValue(true);
  clerk.removeFromTeam.mockResolvedValue(true);
  admin = { workspaceId: `org_${randomUUID()}`, userId: "user_admin", isAdmin: true };
  await ensureWorkspace(admin.workspaceId);
});
afterAll(() => db.$disconnect());

/** One open invitation that was sent from a chat. */
async function invited() {
  const { id: projectId } = await createProject(admin, { requestId: randomUUID() });
  const email = "sara@company.com";
  await db.projectInvite.create({
    data: { projectId, email, workspaceId: admin.workspaceId, invitedByUserId: admin.userId },
  });
  clerk.listTeamInvites.mockResolvedValue([{ id: "inv_1", email }]);
  return () => db.projectInvite.count({ where: { projectId, email } });
}

it("refuses every change from someone who isn't an admin, before asking Clerk", async () => {
  const member = { ...admin, isAdmin: false };
  const results = await Promise.all([
    changeRole(member, { userId: "user_b", isAdmin: true }),
    removeTeammate(member, { userId: "user_b" }),
    inviteTeammate(member, { email: "a@company.com", redirectUrl }),
    cancelInvite(member, { invitationId: "inv_1" }),
    resendInvite(member, { invitationId: "inv_1", redirectUrl }),
  ]);
  expect(results.every((result) => !result.ok)).toBe(true);
  for (const call of Object.values(clerk)) expect(call).not.toHaveBeenCalled();
});

it("never lets an admin demote or remove themselves, so a team keeps one", async () => {
  expect(await changeRole(admin, { userId: admin.userId, isAdmin: false })).toMatchObject({ ok: false });
  expect(await removeTeammate(admin, { userId: admin.userId })).toMatchObject({ ok: false });
  expect(await changeRole(admin, { userId: "user_b", isAdmin: true })).toEqual({ ok: true });
  expect(clerk.setTeamRole).toHaveBeenCalledExactlyOnceWith(admin.workspaceId, "user_b", true);
  expect(clerk.removeFromTeam).not.toHaveBeenCalled();
});

it("canceling an invite also takes it out of the chat; sending it again keeps it there", async () => {
  const inChat = await invited();
  expect(await resendInvite(admin, { invitationId: "inv_1", redirectUrl })).toEqual({ ok: true });
  expect(await inChat()).toBe(1);
  expect(await cancelInvite(admin, { invitationId: "inv_1" })).toEqual({ ok: true });
  expect(await inChat()).toBe(0);
});

it("does nothing with an invitation of another team", async () => {
  const inChat = await invited();
  expect(await cancelInvite(admin, { invitationId: "inv_other" })).toMatchObject({ ok: false });
  expect(clerk.revokeTeamInvite).not.toHaveBeenCalled();
  expect(await inChat()).toBe(1);
});

import { beforeEach, expect, it, vi } from "vitest";

const { protect, redirect, ensureWorkspace } = vi.hoisted(() => ({
  protect: vi.fn(),
  // Next's redirect() throws to stop rendering, so the stand-in must throw as well.
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
  ensureWorkspace: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({ auth: { protect } }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/server/workspaces/workspaces", () => ({ ensureWorkspace }));

const { requireWorkspace } = await import("@/server/auth/session");

beforeEach(() => vi.clearAllMocks());

it("returns the workspace from the verified session", async () => {
  protect.mockResolvedValue({ userId: "user_1", orgId: "org_1", has: () => true });

  expect(await requireWorkspace()).toEqual({ workspaceId: "org_1", userId: "user_1", isAdmin: true });
  expect(ensureWorkspace).toHaveBeenCalledWith("org_1");
});

it("sends a person without a workspace to choose one and writes nothing", async () => {
  protect.mockResolvedValue({ userId: "user_1", orgId: null, has: () => false });

  await expect(requireWorkspace()).rejects.toThrow("redirect:/choose-workspace");
  expect(ensureWorkspace).not.toHaveBeenCalled();
});

it("stops before touching the database when nobody is signed in", async () => {
  protect.mockRejectedValue(new Error("signed out"));

  await expect(requireWorkspace()).rejects.toThrow("signed out");
  expect(ensureWorkspace).not.toHaveBeenCalled();
});

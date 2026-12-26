import { createHmac, randomUUID } from "node:crypto";
import { ClerkAPIResponseError } from "@clerk/shared/error";
import { NextRequest } from "next/server";
import { afterAll, afterEach, beforeEach, expect, it, vi } from "vitest";
import { PLANS } from "@/config/plans";
import type { WorkspaceContext } from "@/server/auth/session";
import type { SubscriptionItem } from "@/server/billing/subscription";

const getSubscription = vi.hoisted(() => vi.fn());
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({ billing: { getOrganizationBillingSubscription: getSubscription } }),
}));

const { POST } = await import("@/app/api/webhooks/clerk/route");
const { applyPlan, getPlan, syncPlan } = await import("@/server/billing/plan");
const { toPlanState } = await import("@/server/billing/subscription");
const { getCreditBalance, reserveCredits } = await import("@/server/credits/credits");
const { getDb } = await import("@/server/db/client");
const { ensureWorkspace } = await import("@/server/workspaces/workspaces");

const FREE = PLANS.free.credits;
const db = getDb();
const DAY = 86_400_000;
const start = Date.now() - 10 * DAY;
let ctx: WorkspaceContext;

const item = (slug: string, from = start, over: Partial<SubscriptionItem> = {}): SubscriptionItem => ({
  id: `item_${slug}`,
  status: "active",
  periodStart: from,
  periodEnd: from + 30 * DAY,
  isFreeTrial: false,
  plan: { slug },
  ...over,
});
const apply = (items: SubscriptionItem[], now = Date.now()) => applyPlan(ctx.workspaceId, toPlanState(items, now));
const spend = (amount: number) =>
  db.$transaction((tx) => reserveCredits(tx, { ...ctx, jobId: randomUUID(), amount }));

async function balance() {
  const { creditBalance } = await db.workspace.findUniqueOrThrow({ where: { id: ctx.workspaceId } });
  const { _sum } = await db.creditEntry.aggregate({ where: { workspaceId: ctx.workspaceId }, _sum: { amount: true } });
  expect(_sum.amount ?? 0).toBe(creditBalance);
  return creditBalance;
}

const secret = Buffer.from("a-test-signing-secret-of-32-byte").toString("base64");
function delivery(body: object, key = secret) {
  const id = `msg_${randomUUID()}`;
  const time = Math.floor(Date.now() / 1000).toString();
  const text = JSON.stringify(body);
  const signature = createHmac("sha256", Buffer.from(key, "base64")).update(`${id}.${time}.${text}`).digest("base64");
  return new NextRequest("https://app.test/api/webhooks/clerk", {
    method: "POST",
    body: text,
    headers: { "svix-id": id, "svix-timestamp": time, "svix-signature": `v1,${signature}` },
  });
}
const paidEvent = () => ({
  type: "subscription.active",
  data: { id: "sub_1", payer: { organization_id: ctx.workspaceId } },
});

afterEach(() => vi.unstubAllEnvs());
beforeEach(async () => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("CLERK_WEBHOOK_SIGNING_SECRET", `whsec_${secret}`);
  ctx = { workspaceId: `org_${randomUUID()}`, userId: `user_${randomUUID()}`, isAdmin: true };
  await ensureWorkspace(ctx.workspaceId);
});
afterAll(() => db.$disconnect());

it("grants a paid period once when the webhook is delivered 5 times together", async () => {
  getSubscription.mockResolvedValue({ subscriptionItems: [item("pro")] });
  const answers = await Promise.all(Array.from({ length: 5 }, () => POST(delivery(paidEvent()))));
  expect(answers.map((answer) => answer.status)).toEqual([200, 200, 200, 200, 200]);
  expect(await balance()).toBe(150);
  expect(await getPlan(ctx.workspaceId)).toMatchObject({ plan: "pro", planPastDue: false });
});

it("refuses a webhook with a wrong signature and asks Clerk nothing", async () => {
  const wrong = Buffer.from("someone-elses-signing-secret-32b").toString("base64");
  expect((await POST(delivery(paidEvent(), wrong))).status).toBe(400);
  expect(getSubscription).not.toHaveBeenCalled();
});

it("asks for another delivery when Clerk can't be reached", async () => {
  getSubscription.mockRejectedValue(new Error("offline"));
  expect((await POST(delivery(paidEvent()))).status).toBe(500);
  expect(await balance()).toBe(0);
});

it("renews: unused credits end and the new ones arrive", async () => {
  await apply([item("pro")]);
  await spend(100);
  const next = start + 30 * DAY;
  await apply([item("pro", next)], next + 1000);
  expect(await balance()).toBe(150);
});

it("adds only the difference when upgrading in the middle of a period", async () => {
  await apply([item("pro")]);
  await spend(100);
  const team = item("team", Date.now());
  await Promise.all([apply([team, item("pro", start, { status: "ended" })]), apply([team])]);
  expect(await balance()).toBe(50 + 350);
});

it("keeps a canceled plan until the paid period ends, then goes back to free", async () => {
  const canceled = item("pro", start, { status: "canceled" });
  await apply([canceled]);
  expect(await balance()).toBe(150);

  await apply([canceled, item("free_org", start + 30 * DAY)], start + 31 * DAY);
  expect((await getPlan(ctx.workspaceId)).plan).toBe("free");
  expect(await getCreditBalance(ctx)).toBe(FREE);
  expect(await balance()).toBe(FREE);
});

it("gives no credits for an unpaid renewal until it is paid", async () => {
  await apply([item("pro")]);
  await spend(150);
  const next = start + 30 * DAY;
  await apply([item("pro", next, { status: "past_due" })], next + 1000);
  expect(await balance()).toBe(0);
  expect((await getPlan(ctx.workspaceId)).planPastDue).toBe(true);

  await apply([item("pro", next)], next + 2000);
  expect(await balance()).toBe(150);
});

it("ignores an older answer that arrives after a newer one", async () => {
  await apply([item("team", Date.now())]);
  await apply([item("pro")]);
  expect((await getPlan(ctx.workspaceId)).plan).toBe("team");
  expect(await balance()).toBe(500);
});

it("does not give the free images a second time when a paid plan ends", async () => {
  expect(await getCreditBalance(ctx)).toBe(FREE);
  await spend(FREE);
  await apply([item("pro")]);
  const canceled = item("pro", start, { status: "canceled" });
  await apply([canceled, item("free_org", start + 30 * DAY)], start + 31 * DAY);
  expect((await getPlan(ctx.workspaceId)).plan).toBe("free");
  expect(await getCreditBalance(ctx)).toBe(0);
  expect(await balance()).toBe(0);
});

it("gives a paid workspace no free credits", async () => {
  await apply([item("team")]);
  await spend(500);
  expect(await getCreditBalance(ctx)).toBe(0);
});

it.each([
  { mode: "test", key: "sk_test_x", plan: "free", images: FREE },
  { mode: "live", key: "sk_live_x", plan: "team", images: 500 },
])("on the public site, a Team checkout in Clerk's $mode mode leads to $plan", async ({ key, plan, images }) => {
  await getCreditBalance(ctx);
  getSubscription.mockResolvedValue({ subscriptionItems: [item("team")] });
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("CLERK_SECRET_KEY", key);
  await syncPlan(ctx.workspaceId);
  expect((await getPlan(ctx.workspaceId)).plan).toBe(plan);
  expect(await balance()).toBe(images);
});

it("keeps a paid plan when Clerk knows no subscription, and rejects unknown plans", async () => {
  await apply([item("pro")]);
  getSubscription.mockRejectedValue(new ClerkAPIResponseError("none", { data: [], status: 404 }));
  await syncPlan(ctx.workspaceId);
  expect((await getPlan(ctx.workspaceId)).plan).toBe("pro");
  expect(() => toPlanState([item("gold")], Date.now())).toThrow(/gold/);
});

it("keeps the free images when a first payment fails and the upgrade ends", async () => {
  expect(await getCreditBalance(ctx)).toBe(FREE);
  await spend(3);
  const unpaid = item("pro", start, { status: "past_due" });
  await apply([unpaid]);
  expect(await getPlan(ctx.workspaceId)).toMatchObject({ plan: "free", planPastDue: true }); // Nothing was paid yet.
  expect(await getCreditBalance(ctx)).toBe(FREE - 3);

  await apply([item("free_org")]);
  expect(await getPlan(ctx.workspaceId)).toMatchObject({ plan: "free", planPastDue: false });
  expect(await getCreditBalance(ctx)).toBe(FREE - 3);
  expect(await balance()).toBe(FREE - 3);
});

it("gives a full paid month when the failed first payment succeeds after all", async () => {
  await getCreditBalance(ctx);
  await apply([item("pro", start, { status: "past_due" })]);
  await apply([item("pro")]);
  expect(await getPlan(ctx.workspaceId)).toMatchObject({ plan: "pro", planPastDue: false });
  expect(await balance()).toBe(150);
});

it("adds only the difference when the payment for an upgrade needs a second try", async () => {
  await apply([item("pro")]);
  await spend(100);
  const now = Date.now();
  await apply([item("team", now, { status: "past_due" })]);
  await apply([item("team", now)]);
  expect(await balance()).toBe(50 + 350);
});

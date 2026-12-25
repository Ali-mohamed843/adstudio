import { verifyWebhook } from "@clerk/nextjs/webhooks";
import type { NextRequest } from "next/server";
import { syncPlan } from "@/server/billing/plan";
import { env } from "@/server/config/env";
import { ensureWorkspace } from "@/server/workspaces/workspaces";

/** Has no session: the signature is what proves that Clerk sent it. */
export async function POST(request: NextRequest) {
  const { CLERK_WEBHOOK_SIGNING_SECRET: signingSecret } = env.clerkWebhook();
  let event;
  try {
    event = await verifyWebhook(request, { signingSecret });
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  const workspaceId = "payer" in event.data ? event.data.payer?.organization_id : undefined;
  if (workspaceId) {
    try {
      await ensureWorkspace(workspaceId);
      await syncPlan(workspaceId);
    } catch (cause) {
      // Any answer other than 2xx makes Clerk deliver it again later.
      console.error("billing.sync_failed", { workspaceId, event: event.type, reason: (cause as Error).message });
      return new Response("Try again", { status: 500 });
    }
  }
  return new Response("OK");
}

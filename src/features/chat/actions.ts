"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import type { z } from "zod";
import { requireWorkspace, type WorkspaceContext } from "@/server/auth/session";
import { addMember, inviteByEmail, removeMember, type ChatResult } from "@/server/chat/members";
import { postMessage } from "@/server/chat/messages";
import { isWithinLimit, TOO_FAST } from "@/server/limits/rate-limit";
import { inviteSchema, memberSchema, messageSchema } from "./schemas";

// Server actions are public endpoints. Each one checks the session and parses its own input.

async function handle<T>(
  schema: z.ZodType<T>,
  input: unknown,
  limit: "message" | "people",
  run: (ctx: WorkspaceContext, input: T) => Promise<ChatResult>,
): Promise<ChatResult> {
  const ctx = await requireWorkspace();
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  if (!(await isWithinLimit(ctx, limit))) return { ok: false, message: TOO_FAST };
  const result = await run(ctx, parsed.data);
  if (result.ok) refresh();
  return result;
}

export async function sendMessageAction(input: unknown) {
  return handle(messageSchema, input, "message", postMessage);
}

export async function addMemberAction(input: unknown) {
  return handle(memberSchema, input, "people", addMember);
}

export async function removeMemberAction(input: unknown) {
  return handle(memberSchema, input, "people", removeMember);
}

export async function inviteAction(input: unknown) {
  return handle(inviteSchema, input, "people", async (ctx, data) => {
    // Next.js already refused the request if this address isn't the app's own.
    const origin = (await headers()).get("origin");
    if (!origin) return { ok: false, message: "Reload the page and try again." };
    return inviteByEmail(ctx, { ...data, redirectUrl: `${origin}/join` });
  });
}

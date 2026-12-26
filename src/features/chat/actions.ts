"use server";

import { runAction } from "@/server/actions/run-action";
import { joinUrl } from "@/server/auth/join-url";
import { addMember, inviteByEmail, removeMember } from "@/server/chat/members";
import { postMessage } from "@/server/chat/messages";
import { inviteSchema, memberSchema, messageSchema } from "./schemas";

export async function sendMessageAction(input: unknown) {
  return runAction({ schema: messageSchema, limit: "message" }, input, postMessage);
}

export async function addMemberAction(input: unknown) {
  return runAction({ schema: memberSchema, limit: "people" }, input, addMember);
}

export async function removeMemberAction(input: unknown) {
  return runAction({ schema: memberSchema, limit: "people" }, input, removeMember);
}

export async function inviteAction(input: unknown) {
  return runAction({ schema: inviteSchema, limit: "people" }, input, async (ctx, data) =>
    inviteByEmail(ctx, { ...data, redirectUrl: await joinUrl() }),
  );
}

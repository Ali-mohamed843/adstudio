"use server";

import { runAction } from "@/server/actions/run-action";
import { joinUrl } from "@/server/auth/join-url";
import { cancelInvite, changeRole, inviteTeammate, removeTeammate, resendInvite } from "@/server/team/team";
import { invitationSchema, roleSchema, teamEmailSchema, teammateSchema } from "./schemas";

export async function changeRoleAction(input: unknown) {
  return runAction({ schema: roleSchema, limit: "people" }, input, changeRole);
}

export async function removeTeammateAction(input: unknown) {
  return runAction({ schema: teammateSchema, limit: "people" }, input, removeTeammate);
}

export async function cancelInviteAction(input: unknown) {
  return runAction({ schema: invitationSchema, limit: "people" }, input, cancelInvite);
}

export async function resendInviteAction(input: unknown) {
  return runAction({ schema: invitationSchema, limit: "people" }, input, async (ctx, data) =>
    resendInvite(ctx, { ...data, redirectUrl: await joinUrl() }),
  );
}

export async function inviteTeammateAction(input: unknown) {
  return runAction({ schema: teamEmailSchema, limit: "people" }, input, async (ctx, data) =>
    inviteTeammate(ctx, { ...data, redirectUrl: await joinUrl() }),
  );
}

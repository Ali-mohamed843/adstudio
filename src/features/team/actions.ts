"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import type { z } from "zod";
import { requireWorkspace, type WorkspaceContext } from "@/server/auth/session";
import { isWithinLimit, TOO_FAST } from "@/server/limits/rate-limit";
import {
  cancelInvite,
  changeRole,
  inviteTeammate,
  removeTeammate,
  resendInvite,
  type TeamResult,
} from "@/server/team/team";
import { invitationSchema, roleSchema, teamEmailSchema, teammateSchema } from "./schemas";

// Server actions are public endpoints. Each one checks the session and parses its own input.

async function handle<T>(
  schema: z.ZodType<T>,
  input: unknown,
  run: (ctx: WorkspaceContext, input: T) => Promise<TeamResult>,
): Promise<TeamResult> {
  const ctx = await requireWorkspace();
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  if (!(await isWithinLimit(ctx, "people"))) return { ok: false, message: TOO_FAST };
  const result = await run(ctx, parsed.data);
  if (result.ok) refresh();
  return result;
}

/** Where the link in an invitation leads. Next.js already refused requests from other sites. */
async function withJoinUrl(run: (redirectUrl: string) => Promise<TeamResult>): Promise<TeamResult> {
  const origin = (await headers()).get("origin");
  return origin ? run(`${origin}/join`) : { ok: false, message: "Reload the page and try again." };
}

export async function changeRoleAction(input: unknown) {
  return handle(roleSchema, input, changeRole);
}

export async function removeTeammateAction(input: unknown) {
  return handle(teammateSchema, input, removeTeammate);
}

export async function cancelInviteAction(input: unknown) {
  return handle(invitationSchema, input, cancelInvite);
}

export async function resendInviteAction(input: unknown) {
  return handle(invitationSchema, input, (ctx, data) =>
    withJoinUrl((redirectUrl) => resendInvite(ctx, { ...data, redirectUrl })),
  );
}

export async function inviteTeammateAction(input: unknown) {
  return handle(teamEmailSchema, input, (ctx, data) =>
    withJoinUrl((redirectUrl) => inviteTeammate(ctx, { ...data, redirectUrl })),
  );
}

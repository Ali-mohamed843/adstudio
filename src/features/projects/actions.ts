"use server";

import { redirect } from "next/navigation";
import { runAction } from "@/server/actions/run-action";
import { archiveProject, createProject, renameProject } from "@/server/projects/projects";
import { createProjectSchema, projectIdSchema, renameProjectSchema } from "./schemas";

export type CreateProjectResult = { ok: true; projectId: string } | { ok: false; message: string };
export type ActionResult = { ok: true } | { ok: false; message: string };

const NOT_FOUND = "This chat no longer exists, or you can’t change it.";

export async function createProjectAction(input: unknown): Promise<CreateProjectResult> {
  return runAction({ schema: createProjectSchema, limit: "project" }, input, async (ctx, data) => {
    const { id } = await createProject(ctx, data);
    return { ok: true, projectId: id } as const;
  });
}

export async function renameProjectAction(input: unknown): Promise<ActionResult> {
  return runAction({ schema: renameProjectSchema, limit: "change" }, input, async (ctx, data) =>
    (await renameProject(ctx, data)) ? { ok: true } : { ok: false, message: NOT_FOUND },
  );
}

export async function archiveProjectAction(projectId: unknown): Promise<ActionResult> {
  return runAction({ schema: projectIdSchema, limit: "change" }, projectId, async (ctx, id) =>
    (await archiveProject(ctx, id)) ? redirect("/chats") : { ok: false, message: NOT_FOUND },
  );
}

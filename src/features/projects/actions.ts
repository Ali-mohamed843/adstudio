"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireWorkspace } from "@/server/auth/session";
import { isWithinLimit, TOO_FAST } from "@/server/limits/rate-limit";
import { archiveProject, createProject, renameProject } from "@/server/projects/projects";
import { createProjectSchema, projectIdSchema, renameProjectSchema } from "./schemas";

// Server actions are public endpoints. Each one checks the session and parses its own input.

export type CreateProjectResult = { ok: true; projectId: string } | { ok: false; message: string };
export type ActionResult = { ok: true } | { ok: false; message: string };

const NOT_FOUND = "This project no longer exists, or you can’t change it.";

export async function createProjectAction(input: unknown): Promise<CreateProjectResult> {
  const ctx = await requireWorkspace();
  const parsed = createProjectSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  if (!(await isWithinLimit(ctx, "project"))) return { ok: false, message: TOO_FAST };
  const { id } = await createProject(ctx, parsed.data);
  return { ok: true, projectId: id };
}

export async function renameProjectAction(input: unknown): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  const parsed = renameProjectSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  if (!(await renameProject(ctx, parsed.data))) return { ok: false, message: NOT_FOUND };
  refresh();
  return { ok: true };
}

export async function archiveProjectAction(projectId: unknown): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  const parsed = projectIdSchema.safeParse(projectId);
  if (!parsed.success || !(await archiveProject(ctx, parsed.data))) {
    return { ok: false, message: NOT_FOUND };
  }
  redirect("/dashboard");
}

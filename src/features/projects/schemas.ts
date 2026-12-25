import { z } from "zod";

/** Shared by the form and the server, so both apply the same limit. */
export const PROJECT_NAME_MAX = 80;

export const projectNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a project name.")
  .max(PROJECT_NAME_MAX, `Use ${PROJECT_NAME_MAX} characters or fewer.`);

export const projectIdSchema = z.uuid();

export const createProjectSchema = z.object({ name: projectNameSchema, requestId: z.uuid() });

export const renameProjectSchema = z.object({ projectId: projectIdSchema, name: projectNameSchema });

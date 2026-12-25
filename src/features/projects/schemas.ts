import { z } from "zod";
import { CHAT_NAME_MAX } from "@/config/chat";

/** Shared by the form and the server, so both apply the same limit. */
export const projectNameSchema = z
  .string()
  .trim()
  .min(1, "Give the chat a name.")
  .max(CHAT_NAME_MAX, `Use ${CHAT_NAME_MAX} characters or fewer.`);

export const projectIdSchema = z.uuid();

/** A new chat has no name yet: its first words give it one. */
export const createProjectSchema = z.object({ requestId: z.uuid() });

export const renameProjectSchema = z.object({ projectId: projectIdSchema, name: projectNameSchema });

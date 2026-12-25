import { z } from "zod";
import { MESSAGE_MAX } from "@/config/chat";

export const messageSchema = z.object({
  projectId: z.uuid(),
  requestId: z.uuid(),
  text: z
    .string()
    .trim()
    .min(1, "Write something first.")
    .max(MESSAGE_MAX, `Keep a message under ${MESSAGE_MAX} characters.`),
});

export const memberSchema = z.object({ projectId: z.uuid(), userId: z.string().min(1).max(100) });

export const inviteSchema = z.object({
  projectId: z.uuid(),
  email: z.email("Enter an email address, like name@company.com.").max(254),
});

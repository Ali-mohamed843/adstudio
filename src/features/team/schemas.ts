import { z } from "zod";

const userId = z.string().min(1).max(100);

export const teamEmailSchema = z.object({
  email: z.email("Enter an email address, like name@company.com.").max(254),
});
export const roleSchema = z.object({ userId, isAdmin: z.boolean() });
export const teammateSchema = z.object({ userId });
export const invitationSchema = z.object({ invitationId: z.string().min(1).max(100) });

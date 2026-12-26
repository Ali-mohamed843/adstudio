import "server-only";
import { z } from "zod";

/**
 * The only place that reads server environment variables. Each service is checked on
 * first use, so a missing key fails with a clear message in the feature that needs it
 * and the rest of the app keeps working.
 */
const appSchema = z.object({
  APP_URL: z
    .literal("")
    .transform(() => undefined)
    .or(z.url({ protocol: /^https?$/ }))
    .optional(),
});

const databaseSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

const cloudinarySchema = z.object({
  CLOUDINARY_CLOUD_NAME: z.string().min(1),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
});

const clerkSchema = z.object({
  CLERK_SECRET_KEY: z.string().min(1),
});

const clerkWebhookSchema = z.object({
  CLERK_WEBHOOK_SIGNING_SECRET: z.string().min(1),
});

const cronSchema = z.object({
  CRON_SECRET: z.string().min(16),
});

const imagesSchema = z.discriminatedUnion("IMAGE_PROVIDER", [
  z.object({ IMAGE_PROVIDER: z.literal("openai"), OPENAI_API_KEY: z.string().min(1) }),
  // Costs nothing and returns the product photo itself. For interface work and tests.
  z.object({ IMAGE_PROVIDER: z.literal("fake") }),
]);

function read<T extends z.ZodType>(service: string, schema: T, values: unknown = process.env): z.infer<T> {
  const result = schema.safeParse(values);
  if (!result.success) {
    // Report names only. Zod messages can echo the value, which may be a secret.
    const names = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`${service} is not configured. Check these variables in .env.local: ${names}`);
  }
  return result.data;
}

export const env = {
  app: () => read("App address", appSchema),
  database: () => read("Database", databaseSchema),
  cloudinary: () => read("Cloudinary", cloudinarySchema),
  clerk: () => read("Clerk", clerkSchema),
  clerkWebhook: () => read("Clerk webhooks", clerkWebhookSchema),
  cron: () => read("Scheduled cleanup", cronSchema),
  images: () =>
    read("Image generation", imagesSchema, { ...process.env, IMAGE_PROVIDER: process.env.IMAGE_PROVIDER || "openai" }),
};

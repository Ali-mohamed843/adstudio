import "server-only";
import { z } from "zod";

/**
 * The only place that reads server environment variables. Each service is checked on
 * first use, so a missing key fails with a clear message in the feature that needs it
 * and the rest of the app keeps working.
 */
const databaseSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

const cloudinarySchema = z.object({
  CLOUDINARY_CLOUD_NAME: z.string().min(1),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
});

function read<T extends z.ZodType>(service: string, schema: T): z.infer<T> {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    // Report names only. Zod messages can echo the value, which may be a secret.
    const names = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`${service} is not configured. Check these variables in .env.local: ${names}`);
  }
  return result.data;
}

export const env = {
  database: () => read("Database", databaseSchema),
  cloudinary: () => read("Cloudinary", cloudinarySchema),
};

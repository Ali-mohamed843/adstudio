import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: [".env.local", ".env"], quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Migrations need a direct connection. The app itself can use a pooled one.
  // Read directly instead of through `env()`, which throws when the variable is
  // missing: `prisma generate` has to work on a machine without a database.
  // Vercel's Neon integration names its direct connection DATABASE_URL_UNPOOLED.
  datasource: {
    url: process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || "",
  },
});

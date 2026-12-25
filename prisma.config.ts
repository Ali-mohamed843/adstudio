import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: [".env.local", ".env"], quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Read directly instead of through `env()`, which throws when the variable is
  // missing: `prisma generate` has to work on a machine without a database.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});

import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Each outside service has one owner module. These rules fail the build when code goes around it.
const databaseClient = {
  group: ["@/server/db/*", "@/generated/prisma/*", "@prisma/*"],
  message: "Only src/server may use the database. Call a function from src/server/<domain> instead.",
};

const cloudinary = {
  group: ["cloudinary"],
  message: "Only src/server/storage may use Cloudinary.",
};

const openai = {
  group: ["openai", "openai/*"],
  message: "Only src/server/generation may use OpenAI.",
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/app/**", "src/components/**", "src/features/**", "src/lib/**"],
    rules: { "no-restricted-imports": ["error", { patterns: [databaseClient, cloudinary, openai] }] },
  },
  {
    files: ["src/server/**"],
    ignores: ["src/server/storage/**", "src/server/generation/**"],
    rules: { "no-restricted-imports": ["error", { patterns: [cloudinary, openai] }] },
  },
  {
    files: ["src/server/storage/**"],
    rules: { "no-restricted-imports": ["error", { patterns: [openai] }] },
  },
  {
    files: ["src/server/generation/**"],
    rules: { "no-restricted-imports": ["error", { patterns: [cloudinary] }] },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "src/generated/**"]),
]);

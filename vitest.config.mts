import path from "node:path";
import { defineConfig } from "vitest/config";

/** These run the daily cleanup, which covers the old rows of every team, so also those of other tests. */
const CLEANUP = ["cleanup", "hardening", "uploads"].map((name) => `tests/integration/${name}.test.ts`);

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // `server-only` throws outside a React Server build; tests run in plain Node.
      "server-only": path.resolve(import.meta.dirname, "tests/server-only-stub.ts"),
    },
  },
  test: {
    environment: "node",
    setupFiles: ["tests/setup.ts"],
    projects: [
      {
        extends: true,
        test: { name: "main", include: ["tests/**/*.test.ts"], exclude: CLEANUP, sequence: { groupOrder: 0 } },
      },
      {
        extends: true,
        test: { name: "cleanup", include: CLEANUP, fileParallelism: false, sequence: { groupOrder: 1 } },
      },
    ],
  },
});

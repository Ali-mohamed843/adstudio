import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Failure messages name the variable or file only, so a real value never reaches a log.
it("keeps real values out of .env.example", () => {
  const filled = readFileSync(".env.example", "utf8")
    .split("\n")
    .map((line) => /^([A-Z0-9_]+)=(.+)$/.exec(line.trim()))
    .filter((match) => match !== null)
    .filter(([, name]) => /DATABASE_URL|KEY|SECRET|TOKEN|CLOUD_NAME/.test(name))
    .map(([, name]) => name);
  expect(filled).toEqual([]);
});

it("tracks no other environment file", () => {
  const files = execFileSync("git", ["ls-files", "--", ".env*", "**/.env*"], { encoding: "utf8" });
  expect(files.trim().split("\n")).toEqual([".env.example"]);
});

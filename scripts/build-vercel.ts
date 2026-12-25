import { execSync } from "node:child_process";

// Only production changes its database. Preview builds of unmerged branches must not:
// their migrations may never reach main. A failed migration stops the release.
const run = (command: string) => execSync(command, { stdio: "inherit" });

if (process.env.VERCEL_ENV === "production") run("npx prisma migrate deploy");
run("npx next build");

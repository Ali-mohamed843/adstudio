import { execSync } from "node:child_process";
import "../tests/setup";

// Importing the setup file sets DATABASE_URL to the test database after checking its name.
execSync("npx prisma migrate deploy", { stdio: "inherit" });

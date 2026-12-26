/**
 * Integration tests write rows, so they use their own variable and only accept a database
 * whose name ends in _test. A wrong .env.local can never point them at real data.
 */
const url =
  process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:55432/adstudio_test";

if (!new URL(url).pathname.endsWith("_test")) {
  throw new Error("TEST_DATABASE_URL must name a database that ends in _test.");
}

process.env.DATABASE_URL = url;
process.env.DIRECT_DATABASE_URL = url; // Migrations prefer this one, so it must not come from .env.local.

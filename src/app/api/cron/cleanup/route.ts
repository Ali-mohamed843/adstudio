import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "@/server/config/env";
import { failStuckJobs } from "@/server/generation/jobs";
import { removeAbandonedUploads } from "@/server/photos/photos";

export const maxDuration = 300;

const digest = (text: string) => createHash("sha256").update(text).digest();

/** For the scheduler, once a day. Safe to run at any time and more than once. */
export async function GET(request: Request) {
  // Read first: it tells Next.js that this never runs at build time.
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${env.cron().CRON_SECRET}`;
  // Hashes have equal lengths, so the comparison tells nothing about the secret.
  if (!timingSafeEqual(digest(given), digest(expected))) {
    return new Response("Unauthorized", { status: 401 });
  }
  await failStuckJobs();
  const uploads = await removeAbandonedUploads();
  console.info("cleanup.done", { uploads });
  return Response.json({ uploads });
}

import "server-only";
import { env } from "@/server/config/env";

/**
 * Whether plans can be bought. In Clerk's test mode a made-up card pays for everything, so on
 * the public site anyone could get hundreds of images that really cost money. Live Clerk keys
 * open the plans. On a developer's computer they are always open.
 */
export function arePaidPlansOpen(): boolean {
  return process.env.NODE_ENV !== "production" || !env.clerk().CLERK_SECRET_KEY.startsWith("sk_test_");
}

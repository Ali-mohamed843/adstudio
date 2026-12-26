import "server-only";
import { headers } from "next/headers";
import { env } from "@/server/config/env";

/**
 * Where the link in an invitation leads. It goes out by email, so it uses the configured
 * address of the app and not what a request claims. Without one, as in local development,
 * it is the address of the page: Next.js refuses actions sent from any other site.
 */
export async function joinUrl(): Promise<string> {
  const base = env.app().APP_URL ?? (await headers()).get("origin");
  if (!base) throw new Error("The address of the app is unknown. Set APP_URL.");
  return new URL("/join", base).href;
}

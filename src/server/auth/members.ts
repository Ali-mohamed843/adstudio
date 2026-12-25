import "server-only";
import { clerkClient } from "@clerk/nextjs/server";

const UNKNOWN = "A teammate";

/** Display names for user ids. A name is decoration, so a failure here never breaks a page. */
export async function getMemberNames(userIds: string[]): Promise<(userId: string) => string> {
  const ids = [...new Set(userIds)].slice(0, 100);
  const names = new Map<string, string>();
  try {
    const { data } = await (await clerkClient()).users.getUserList({ userId: ids, limit: 100 });
    for (const user of data) names.set(user.id, user.fullName ?? user.username ?? user.primaryEmailAddress?.emailAddress ?? UNKNOWN);
  } catch {
    console.error("members.names_failed", { count: ids.length });
  }
  return (userId) => names.get(userId) ?? UNKNOWN;
}

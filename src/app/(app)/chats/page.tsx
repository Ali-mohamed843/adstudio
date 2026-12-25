import type { Metadata } from "next";
import { loadChats } from "@/features/chat/load-chats";
import { LiveUpdates } from "@/features/chat/live-updates";
import { ChatsTable } from "@/features/home/chats-table";
import { requireWorkspace } from "@/server/auth/session";
import { acceptInvites } from "@/server/chat/members";
import { getPulse } from "@/server/projects/projects";

export const metadata: Metadata = { title: "Your chats" };

export default async function ChatsPage() {
  const ctx = await requireWorkspace();
  // Everyone lands here after signing in, so an invited person finds their chat waiting.
  await acceptInvites(ctx);
  const pulse = await getPulse(ctx);
  const { chats, people } = await loadChats(ctx);
  return (
    <>
      <LiveUpdates pulse={pulse} />
      <ChatsTable chats={chats} people={people} />
    </>
  );
}

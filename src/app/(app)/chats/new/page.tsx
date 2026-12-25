import type { Metadata } from "next";
import { FirstPhoto } from "@/features/chat/first-photo";
import { requireWorkspace } from "@/server/auth/session";

export const metadata: Metadata = { title: "New chat" };

/** The chat itself is created by the first photo, so looking at this page leaves nothing behind. */
export default async function NewChatPage() {
  await requireWorkspace();
  return (
    <div className="min-h-dvh">
      <h1 className="sr-only">New chat</h1>
      <div className="grid min-h-dvh pb-24 md:pb-0">
        <FirstPhoto />
      </div>
    </div>
  );
}

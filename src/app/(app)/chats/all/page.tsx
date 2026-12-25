import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Page, PageHeading } from "@/components/page";
import { buttonStyles } from "@/components/ui/button";
import { ChatGrid } from "@/features/chat/chat-grid";
import { LiveUpdates } from "@/features/chat/live-updates";
import { loadChats } from "@/features/chat/load-chats";
import { projectIdSchema } from "@/features/projects/schemas";
import { requireWorkspace } from "@/server/auth/session";
import { getPulse } from "@/server/projects/projects";

export const metadata: Metadata = { title: "All chats" };

/** Every chat at once, for finding an old one. The table at /chats holds the newest. */
export default async function AllChatsPage({ searchParams }: PageProps<"/chats/all">) {
  const ctx = await requireWorkspace();
  const pulse = await getPulse(ctx);
  // An edited or stale link falls back to the first page.
  const after = projectIdSchema.safeParse((await searchParams).after).data;
  const { chats, people, nextCursor } = await loadChats(ctx, after);

  return (
    <Page>
      <LiveUpdates pulse={pulse} />
      <PageHeading title="All chats">
        <Link href="/chats/new" className={buttonStyles()}>
          <Plus className="size-5" aria-hidden />
          New chat
        </Link>
      </PageHeading>
      {chats.length > 0 ? <ChatGrid chats={chats} people={people} /> : <p className="text-lg">There are no chats here.</p>}
      {nextCursor && (
        <Link href={`/chats/all?after=${nextCursor}`} className={buttonStyles("secondary", "mt-9")}>
          Older chats
        </Link>
      )}
    </Page>
  );
}

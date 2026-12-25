import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Page, PageHeading } from "@/components/page";
import { buttonStyles } from "@/components/ui/button";
import { ChatGrid } from "@/features/chat/chat-grid";
import { LiveUpdates } from "@/features/chat/live-updates";
import { projectIdSchema } from "@/features/projects/schemas";
import { toPeople } from "@/lib/people";
import { getMemberNames } from "@/server/auth/members";
import { requireWorkspace } from "@/server/auth/session";
import { acceptInvites } from "@/server/chat/members";
import { getPulse, listProjects } from "@/server/projects/projects";

export const metadata: Metadata = { title: "Your chats" };

export default async function ChatsPage({ searchParams }: PageProps<"/chats">) {
  const ctx = await requireWorkspace();
  // Everyone lands here after signing in, so an invited person finds their chat waiting.
  await acceptInvites(ctx);
  const pulse = await getPulse(ctx);
  // An edited or stale link falls back to the first page.
  const cursor = projectIdSchema.safeParse((await searchParams).after).data;
  const { projects, nextCursor } = await listProjects(ctx, cursor);
  const ids = [...new Set(projects.flatMap((chat) => [...chat.memberIds, ...(chat.last ? [chat.last.userId] : [])]))];
  const people = toPeople(ids, await getMemberNames(ids), ctx.userId);

  return (
    <Page>
      <LiveUpdates pulse={pulse} />
      {projects.length === 0 && !cursor ? (
        <FirstVisit />
      ) : (
        <>
          <PageHeading title="Your chats">
            <Link href="/chats/new" className={buttonStyles()}>
              <Plus className="size-5" aria-hidden />
              New chat
            </Link>
            {/* On phones the bottom bar has no room for the account. */}
            <Link href="/account" className={buttonStyles("secondary", "md:hidden")}>
              Your account
            </Link>
          </PageHeading>
          <ChatGrid chats={projects} people={people} />
          {nextCursor && (
            <Link href={`/chats?after=${nextCursor}`} className={buttonStyles("secondary", "mt-9")}>
              Older chats
            </Link>
          )}
        </>
      )}
    </Page>
  );
}

function FirstVisit() {
  return (
    <div className="flex min-h-[70dvh] flex-wrap items-center gap-14">
      <div className="flex-[1_1_24rem]">
      <h1 className="animate-rise display text-[clamp(2.625rem,6vw,5.25rem)]">Your studio is ready</h1>
      <p className="my-5 max-w-md animate-rise text-xl">
        Start a chat, add your product photo and bring in whoever should see it.
      </p>
      <div className="flex flex-wrap gap-2.5">
        <Link href="/chats/new" className={buttonStyles("primary", "min-h-15 px-8 text-lg")}>
          Start your first chat
        </Link>
        <Link href="/workspace" className={buttonStyles("secondary", "min-h-15 px-6")}>
          See your team
        </Link>
      </div>
      </div>
      <figure className="mx-auto w-full max-w-90 animate-swing [animation-delay:0.2s]">
        <div className="rotate-3 rounded-lg bg-paper p-2.5 pb-3.5 shadow-[0_18px_40px_rgb(46_8_20/0.35)]">
          <Image src="/studio/product.webp" alt="" width={700} height={700} priority className="rounded-[3px]" />
          <figcaption className="mt-2.5 text-center font-semibold">Your product goes here</figcaption>
        </div>
      </figure>
    </div>
  );
}

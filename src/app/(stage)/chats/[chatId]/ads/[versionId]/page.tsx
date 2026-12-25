import { ArrowLeft, Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { buttonStyles } from "@/components/ui/button";
import { Compare } from "@/features/compare/compare";
import { requireWorkspace } from "@/server/auth/session";
import { getStudio } from "@/server/generation/versions";

export const metadata: Metadata = { title: "Before and after" };

const paramsSchema = z.object({ chatId: z.uuid(), versionId: z.uuid() });

/** A changed photo beside the one it was changed from, in the dark. */
export default async function ComparePage({ params }: PageProps<"/chats/[chatId]/ads/[versionId]">) {
  const ctx = await requireWorkspace();
  const ids = paramsSchema.safeParse(await params).data;
  const studio = ids && (await getStudio(ctx, { projectId: ids.chatId, versionId: ids.versionId }));
  if (!studio) notFound();
  const { selected, path } = studio;
  const before = path.at(-2);
  const chat = `/chats/${ids.chatId}`;
  if (!selected.url || !before?.url) redirect(chat); // Nothing to compare with.

  return (
    <main className="flex min-h-dvh flex-col gap-4.5 bg-night px-4 py-6 text-lamp sm:px-14">
      <header className="flex flex-wrap items-center gap-3.5">
        <Link href={chat} className={buttonStyles("secondary")}>
          <ArrowLeft className="size-4.5" aria-hidden />
          Back to the chat
        </Link>
        <h1 className="order-last w-full text-center display text-2xl sm:order-none sm:w-auto sm:flex-1">Before and after</h1>
        <Link href={`${chat}/ads/${selected.id}/export`} className={buttonStyles("primary", "ml-auto")}>
          <Download className="size-5" aria-hidden />
          Download
        </Link>
      </header>
      <Compare before={before} after={selected} />
      <p className="text-center text-lg">{selected.message}</p>
    </main>
  );
}

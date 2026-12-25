import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StudioScreen } from "@/features/lamp/studio-screen";
import { projectIdSchema } from "@/features/projects/schemas";
import { requireWorkspace } from "@/server/auth/session";
import { getCreditBalance } from "@/server/credits/credits";
import { getSubject } from "@/server/lamp/lamp";

/** The shoot action makes its photo after responding. */
export const maxDuration = 300;

export const metadata: Metadata = { title: "Phone lamp" };

/** The chat's newest product photo, in the light of a phone. */
export default async function LightPage({ params }: PageProps<"/chats/[chatId]/light">) {
  const ctx = await requireWorkspace();
  const chatId = projectIdSchema.safeParse((await params).chatId).data;
  const subject = chatId && (await getSubject(ctx, chatId));
  if (!subject) notFound();
  const { photoId, name, picture } = subject;
  return <StudioScreen chatId={chatId} photoId={photoId} subject={{ name, picture }} credits={await getCreditBalance(ctx)} />;
}

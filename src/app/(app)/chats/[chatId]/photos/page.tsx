import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Page, PageHeading } from "@/components/page";
import { buttonStyles } from "@/components/ui/button";
import { Gallery, PeopleFilter } from "@/features/gallery/gallery";
import { countPhotos, loadGallery } from "@/features/gallery/load";
import { projectIdSchema } from "@/features/projects/schemas";
import { requireWorkspace } from "@/server/auth/session";
import { getProject } from "@/server/projects/projects";

export const metadata: Metadata = { title: "Photos in this chat" };

export default async function ChatPhotosPage({ params, searchParams }: PageProps<"/chats/[chatId]/photos">) {
  const ctx = await requireWorkspace();
  const projectId = projectIdSchema.safeParse((await params).chatId).data;
  const project = projectId && (await getProject(ctx, projectId));
  if (!project) notFound();
  const { photos, total, people, by, older } = await loadGallery(ctx, await searchParams, project.id);
  const path = `/chats/${project.id}/photos`;

  return (
    <Page>
      <Link href={`/chats/${project.id}`} className={buttonStyles("secondary", "mb-4.5")}>
        <ArrowLeft className="size-4.5" aria-hidden />
        Back to the chat
      </Link>
      <PageHeading title={project.name} note={`${countPhotos(total)} kept from this chat`} />
      <PeopleFilter path={path} people={people} chosen={by} />
      <Gallery photos={photos} people={people} />
      {older && (
        <Link href={`${path}?${older}`} className={buttonStyles("secondary", "mt-8")}>
          Older photos
        </Link>
      )}
    </Page>
  );
}

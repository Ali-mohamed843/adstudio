import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Page } from "@/components/page";
import { ExportEditor } from "@/features/export/export-editor";
import { requireWorkspace } from "@/server/auth/session";
import { getCreditBalance } from "@/server/credits/credits";
import { getExport } from "@/server/headlines/headlines";
import { getProject } from "@/server/projects/projects";

/** Extending an ad runs after the response, on this page's server action. */
export const maxDuration = 300;

export const metadata: Metadata = { title: "Headline and download" };

const paramsSchema = z.object({ chatId: z.uuid(), versionId: z.uuid() });

export default async function ExportPage({ params }: PageProps<"/chats/[chatId]/ads/[versionId]/export">) {
  const ctx = await requireWorkspace();
  const ids = paramsSchema.safeParse(await params).data;
  if (!ids) notFound();

  const [project, data, credits] = await Promise.all([
    getProject(ctx, ids.chatId),
    getExport(ctx, { projectId: ids.chatId, versionId: ids.versionId }),
    getCreditBalance(ctx),
  ]);
  if (!project || !data) notFound();

  return (
    <Page>
      <ExportEditor projectId={project.id} projectName={project.name} credits={credits} data={data} />
    </Page>
  );
}

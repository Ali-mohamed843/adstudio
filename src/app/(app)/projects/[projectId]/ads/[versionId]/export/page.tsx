import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ExportEditor } from "@/features/export/export-editor";
import { requireWorkspace } from "@/server/auth/session";
import { getCreditBalance } from "@/server/credits/credits";
import { getExport } from "@/server/headlines/headlines";
import { getProject } from "@/server/projects/projects";

/** Extending an ad runs after the response, on this page's server action. */
export const maxDuration = 300;

export const metadata: Metadata = { title: "Headline and download" };

const paramsSchema = z.object({ projectId: z.uuid(), versionId: z.uuid() });

export default async function ExportPage({ params }: PageProps<"/projects/[projectId]/ads/[versionId]/export">) {
  const ctx = await requireWorkspace();
  const ids = paramsSchema.safeParse(await params).data;
  if (!ids) notFound();

  const [project, data, credits] = await Promise.all([
    getProject(ctx, ids.projectId),
    getExport(ctx, ids),
    getCreditBalance(ctx),
  ]);
  if (!project || !data) notFound();

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/projects/${project.id}/ads/${data.versionId}`}
          className="font-medium text-cobalt underline underline-offset-2"
        >
          Back to the ad
        </Link>
        <h1 className="mt-1 text-3xl font-bold">Headline and download</h1>
      </div>
      <ExportEditor projectId={project.id} projectName={project.name} credits={credits} data={data} />
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Studio } from "@/features/studio/studio";
import { getMemberNames } from "@/server/auth/members";
import { requireWorkspace } from "@/server/auth/session";
import { getCreditBalance } from "@/server/credits/credits";
import { getStudio } from "@/server/generation/versions";
import { getProject } from "@/server/projects/projects";

/** Edits run after the response, on this page's server action. */
export const maxDuration = 300;

export const metadata: Metadata = { title: "Studio" };

const paramsSchema = z.object({ projectId: z.uuid(), versionId: z.uuid() });

export default async function StudioPage({
  params,
  searchParams,
}: PageProps<"/projects/[projectId]/ads/[versionId]">) {
  const ctx = await requireWorkspace();
  const ids = paramsSchema.safeParse(await params).data;
  if (!ids) notFound();

  const [project, studio] = await Promise.all([getProject(ctx, ids.projectId), getStudio(ctx, ids)]);
  if (!project || !studio) notFound();
  const [credits, nameOf] = await Promise.all([
    getCreditBalance(ctx),
    getMemberNames(studio.path.map((version) => version.authorId)),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/projects/${project.id}`} className="font-medium text-cobalt underline underline-offset-2">
          Back to {project.name}
        </Link>
        <h1 className="mt-1 text-3xl font-bold">Version {studio.selected.number}</h1>
      </div>
      <Studio
        projectId={project.id}
        studio={studio}
        credits={credits}
        comparing={(await searchParams).compare === "1"}
        nameOf={nameOf}
      />
    </div>
  );
}

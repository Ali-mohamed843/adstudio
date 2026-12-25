import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdSection } from "@/features/generation/ad-section";
import { PhotoSection } from "@/features/photos/photo-section";
import { ProjectHeading } from "@/features/projects/project-heading";
import { projectIdSchema } from "@/features/projects/schemas";
import { requireWorkspace } from "@/server/auth/session";
import { getCreditBalance } from "@/server/credits/credits";
import { listJobs } from "@/server/generation/versions";
import { listPhotos } from "@/server/photos/photos";
import { canArchive, getProject } from "@/server/projects/projects";

/** Server actions on this page make images after responding. Jobs older than this are refunded. */
export const maxDuration = 300;

export const metadata: Metadata = { title: "Project" };

export default async function ProjectPage({ params }: PageProps<"/projects/[projectId]">) {
  const ctx = await requireWorkspace();
  const projectId = projectIdSchema.safeParse((await params).projectId).data;
  const project = projectId && (await getProject(ctx, projectId));
  if (!project) notFound();

  // Jobs first: opening the project can refund stuck images, which changes the balance.
  const [photos, jobs] = await Promise.all([listPhotos(ctx, project.id), listJobs(ctx, project.id)]);
  const credits = await getCreditBalance(ctx);

  return (
    <div className="space-y-10">
      <ProjectHeading projectId={project.id} name={project.name} canArchive={canArchive(ctx, project)} />
      <PhotoSection projectId={project.id} photos={photos} />
      <AdSection projectId={project.id} photos={photos} jobs={jobs} credits={credits} />
    </div>
  );
}

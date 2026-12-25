import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectHeading } from "@/features/projects/project-heading";
import { projectIdSchema } from "@/features/projects/schemas";
import { requireWorkspace } from "@/server/auth/session";
import { canArchive, getProject } from "@/server/projects/projects";

export const metadata: Metadata = { title: "Project" };

export default async function ProjectPage({ params }: PageProps<"/projects/[projectId]">) {
  const ctx = await requireWorkspace();
  const projectId = projectIdSchema.safeParse((await params).projectId).data;
  const project = projectId && (await getProject(ctx, projectId));
  if (!project) notFound();

  return (
    <ProjectHeading projectId={project.id} name={project.name} canArchive={canArchive(ctx, project)} />
  );
}

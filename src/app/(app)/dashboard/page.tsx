import type { Metadata } from "next";
import { CreateProjectForm } from "@/features/projects/create-project-form";
import { ProjectGrid } from "@/features/projects/project-grid";
import { projectIdSchema } from "@/features/projects/schemas";
import { requireWorkspace } from "@/server/auth/session";
import { listProjects } from "@/server/projects/projects";

export const metadata: Metadata = { title: "Projects" };

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const ctx = await requireWorkspace();
  // An edited or stale link falls back to the first page.
  const cursor = projectIdSchema.safeParse((await searchParams).after).data;
  const page = await listProjects(ctx, cursor);

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold tracking-tight">Projects</h1>
      <CreateProjectForm />
      <ProjectGrid {...page} />
    </div>
  );
}

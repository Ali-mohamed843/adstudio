import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import type { ProjectPage } from "@/server/projects/projects";

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

export function ProjectGrid({ projects, nextCursor }: ProjectPage) {
  if (projects.length === 0) {
    return (
      <div className="rounded-panel border border-dashed border-ink-soft/50 px-6 py-14 text-center">
        <h2 className="text-lg font-bold">No projects here yet</h2>
        <p className="mx-auto mt-1 max-w-md text-ink-soft">
          Name your first project above. Each one holds a product photo and every ad you make from it.
        </p>
      </div>
    );
  }

  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((project) => (
          <li key={project.id}>
            <Link
              href={`/projects/${project.id}`}
              className="flex h-full min-h-32 flex-col justify-between gap-6 rounded-panel bg-paper p-5 hover:ring-2 hover:ring-cobalt"
            >
              <span className="text-lg font-bold wrap-anywhere">{project.name}</span>
              <span className="text-sm text-ink-soft">Created {dateFormat.format(project.createdAt)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {nextCursor && (
        <Link href={`/dashboard?after=${nextCursor}`} className={buttonStyles("secondary", "mt-6")}>
          Older projects
        </Link>
      )}
    </>
  );
}

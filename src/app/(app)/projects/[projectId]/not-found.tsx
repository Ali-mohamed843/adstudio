import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";

export default function ProjectNotFound() {
  return (
    <div className="max-w-lg space-y-4">
      <h1 className="text-2xl font-bold">Project not found</h1>
      <p className="text-ink-soft">
        It may be archived, or it belongs to another workspace. If you have more than one, switch workspace at the top of
        the page and open the link again.
      </p>
      <Link href="/dashboard" className={buttonStyles("primary")}>
        View projects
      </Link>
    </div>
  );
}

import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="max-w-prose space-y-4">
      <h1 className="text-2xl font-bold">Ad not found</h1>
      <p className="text-ink-soft">Its project may be archived, or it belongs to another workspace.</p>
      <Link href="/dashboard" className={buttonStyles()}>
        View projects
      </Link>
    </div>
  );
}

import type { Metadata } from "next";
import { requireWorkspace } from "@/server/auth/session";

export const metadata: Metadata = { title: "Projects" };

export default async function DashboardPage() {
  await requireWorkspace();
  return <h1 className="text-3xl font-bold tracking-tight">Projects</h1>;
}

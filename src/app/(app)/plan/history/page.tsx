import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { buttonStyles } from "@/components/ui/button";
import { getMemberNames } from "@/server/auth/members";
import { requireWorkspace } from "@/server/auth/session";
import { listCreditHistory } from "@/server/credits/history";

export const metadata: Metadata = { title: "Credit history" };

const time = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export default async function CreditHistoryPage({ searchParams }: PageProps<"/plan/history">) {
  const ctx = await requireWorkspace();
  const before = z.uuid().safeParse((await searchParams).before).data;
  const { lines, next } = await listCreditHistory(ctx, before);
  const nameOf = await getMemberNames(lines.flatMap((line) => line.userId ?? []));

  return (
    <div className="space-y-6">
      <div>
        <Link href="/plan" className="font-medium text-cobalt underline underline-offset-2">
          Back to plan
        </Link>
        <h1 className="mt-1 text-3xl font-bold">Credit history</h1>
        <p className="mt-1 text-ink-soft">Times are in UTC.</p>
      </div>

      {lines.length === 0 ? (
        <p>No credits were added or used {before ? "before this" : "yet"}.</p>
      ) : (
        <ul className="divide-y divide-edge rounded-panel bg-paper">
          {lines.map((line) => (
            <li key={line.id} className="flex items-start justify-between gap-4 p-4">
              <div className="min-w-0">
                <p className="font-medium">{line.what}</p>
                {line.detail && <p className="truncate text-ink-soft">{line.detail}</p>}
                <p className="text-sm text-ink-soft">
                  {line.userId && `${nameOf(line.userId)}, `}
                  <time dateTime={line.createdAt.toISOString()}>{time.format(line.createdAt)}</time>
                </p>
              </div>
              <p className="font-semibold tabular-nums">
                {line.amount > 0 ? "+" : "−"}
                {Math.abs(line.amount)}
              </p>
            </li>
          ))}
        </ul>
      )}
      {next && (
        <Link href={`/plan/history?before=${next}`} className={buttonStyles("secondary")}>
          Show older
        </Link>
      )}
    </div>
  );
}

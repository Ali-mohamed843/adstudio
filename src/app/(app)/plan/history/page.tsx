import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { Page, PageHeading } from "@/components/page";
import { Avatar } from "@/components/ui/avatar";
import { buttonStyles } from "@/components/ui/button";
import { LocalTime } from "@/components/ui/local-time";
import { toPeople } from "@/lib/people";
import { getMemberNames } from "@/server/auth/members";
import { requireWorkspace } from "@/server/auth/session";
import { getCreditBalance } from "@/server/credits/credits";
import { getUsageByPerson, listCreditHistory } from "@/server/credits/history";

export const metadata: Metadata = { title: "Where your images went" };

const STUDIO = { id: "ad-studio", name: "Ad Studio" };

export default async function HistoryPage({ searchParams }: PageProps<"/plan/history">) {
  const ctx = await requireWorkspace();
  const before = z.uuid().safeParse((await searchParams).before).data;
  const [{ lines, next }, usage, left] = await Promise.all([
    listCreditHistory(ctx, before),
    getUsageByPerson(ctx),
    getCreditBalance(ctx),
  ]);
  const ids = [...new Set([...lines.flatMap((line) => line.userId ?? []), ...usage.map((row) => row.userId)])];
  const people = toPeople(ids, await getMemberNames(ids), ctx.userId);
  const most = Math.max(1, ...usage.map((row) => row.images));

  return (
    <Page>
      <PageHeading title="Where your images went">
        <Link href="/plan" className={buttonStyles("secondary")}>
          Plans
        </Link>
      </PageHeading>

      <div className="flex flex-col gap-x-10 gap-y-8 lg:flex-row lg:items-start">
        <div className="min-w-0 lg:flex-2">
          {lines.length === 0 ? (
            <p>No images were added or used {before ? "before this" : "yet"}.</p>
          ) : (
            <ul>
              {lines.map((line, index) => {
                const person = line.userId ? people[line.userId] : STUDIO;
                return (
                  <li
                    key={line.id}
                    className="flex animate-rise items-center gap-3.5 border-b-[1.5px] border-edge py-3"
                    style={{ animationDelay: `${Math.min(index, 10) * 0.04}s` }}
                  >
                    <Avatar person={person} className="size-10" />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{line.what}</p>
                      {line.detail && <p className="truncate">{line.detail}</p>}
                      <p className="text-sm">
                        {person.name}, <LocalTime at={line.createdAt} />
                      </p>
                    </div>
                    <p className="text-lg font-semibold tabular-nums">
                      {line.amount > 0 ? "+" : "−"}
                      {Math.abs(line.amount)}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
          {next && (
            <Link href={`/plan/history?before=${next}`} className={buttonStyles("secondary", "mt-6")}>
              Show older
            </Link>
          )}
        </div>

        <section aria-label="This month" className="order-first rounded-panel lg:order-last lg:min-w-64 lg:flex-1 rounded-bl-sweep bg-gold p-6.5">
          <p className="display text-[4.875rem] tabular-nums">{left}</p>
          <p className="mt-1.5 text-lg">{left === 1 ? "image" : "images"} left</p>
          {usage.length > 0 && (
            <ul className="mt-5.5 flex flex-col gap-3 pb-3 pl-4.5">
              {usage.map(({ userId, images }) => (
                <li key={userId}>
                  <p className="flex gap-2">
                    <span className="min-w-0 flex-1 truncate">{people[userId].name}</span>
                    <b className="tabular-nums">{images}</b>
                  </p>
                  <span aria-hidden className="mt-1 block h-2.5 rounded-full bg-ink" style={{ width: `${(images / most) * 100}%` }} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Page>
  );
}

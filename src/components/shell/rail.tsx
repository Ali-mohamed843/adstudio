import Link from "next/link";
import { PLANS } from "@/config/plans";
import { getMemberNames } from "@/server/auth/members";
import { requireWorkspace } from "@/server/auth/session";
import { getPlan } from "@/server/billing/plan";
import { acceptInvites } from "@/server/chat/members";
import { getCreditBalance } from "@/server/credits/credits";
import { listProjects } from "@/server/projects/projects";
import { RailChats } from "./rail-links";

/** The newest chats. The full list has its own page. */
const CHATS_SHOWN = 12;

/** The parts of the rail that need the database. Rendered inside <Suspense>. */
export async function RailContent({ children }: { children: React.ReactNode }) {
  const ctx = await requireWorkspace();
  await acceptInvites(ctx);
  const [{ projects }, credits, { plan }] = await Promise.all([
    listProjects(ctx),
    getCreditBalance(ctx),
    getPlan(ctx.workspaceId),
  ]);
  const chats = projects.slice(0, CHATS_SHOWN);
  const nameOf = await getMemberNames(chats.flatMap((chat) => chat.last?.userId ?? []));

  return (
    <>
      <RailChats
        chats={chats.map(({ id, name, pictures, last }) => ({
          id,
          name,
          thumbnail: pictures[0] ?? null,
          last: last ? `${last.userId === ctx.userId ? "You" : nameOf(last.userId)}: ${last.text}` : "Nothing here yet",
        }))}
      />
      {children}
      <ImagesLeft credits={credits} monthly={PLANS[plan].monthlyCredits} />
    </>
  );
}

function ImagesLeft({ credits, monthly }: { credits: number; monthly: number }) {
  return (
    <Link href="/plan" className="mx-2 my-2 block shrink-0 text-sm">
      <span className="flex justify-between gap-2">
        <span className="font-semibold">
          {credits} {credits === 1 ? "image" : "images"} left
        </span>
        {/* After an upgrade there can be more than one month's worth. */}
        {credits <= monthly && <span>of {monthly}</span>}
      </span>
      <span aria-hidden className="mt-1.5 block h-2 overflow-hidden rounded-full bg-pine-light">
        <span
          className="block h-full rounded-full bg-lime transition-[width] duration-700"
          style={{ width: `${Math.min(100, (credits / monthly) * 100)}%` }}
        />
      </span>
    </Link>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { TIMELINE_MAX, TIMELINE_STEP } from "@/config/chat";
import { ChatScreen } from "@/features/chat/chat-screen";
import { LiveUpdates } from "@/features/chat/live-updates";
import { PeopleDialog, PeopleList } from "@/features/chat/people-dialog";
import { projectIdSchema } from "@/features/projects/schemas";
import { toPeople } from "@/lib/people";
import { getMemberNames } from "@/server/auth/members";
import { requireWorkspace, type WorkspaceContext } from "@/server/auth/session";
import { arePaidPlansOpen } from "@/server/billing/open";
import { getPlan } from "@/server/billing/plan";
import { getInvites, listMemberIds, listPeople } from "@/server/chat/members";
import { getTimeline } from "@/server/chat/timeline";
import { getCreditBalance } from "@/server/credits/credits";
import { listKeptPhotos } from "@/server/generation/versions";
import { listPhotos } from "@/server/photos/photos";
import { canManage, getProject, getPulse, type ProjectSummary } from "@/server/projects/projects";

/** Server actions on this page make images after responding. A job that outlives this is taken over once. */
export const maxDuration = 300;

export const metadata: Metadata = { title: "Chat" };

const date = new Intl.DateTimeFormat("en", { day: "numeric", month: "long", timeZone: "UTC" });

/** How a team without images gets new ones. */
function moreImages(planPeriodEnd: Date | null): string {
  if (planPeriodEnd) return `New images arrive on ${date.format(planPeriodEnd)}.`;
  return arePaidPlansOpen() ? "Choose a plan to shoot more photos." : "Paid plans open soon.";
}

export default async function ChatPage({ params, searchParams }: PageProps<"/chats/[chatId]">) {
  const ctx = await requireWorkspace();
  const projectId = projectIdSchema.safeParse((await params).chatId).data;
  const project = projectId && (await getProject(ctx, projectId));
  if (!project) notFound();

  const search = await searchParams;
  const wanted = Number(search.show) || TIMELINE_STEP;
  const shown = Math.min(TIMELINE_MAX, Math.max(TIMELINE_STEP, Math.floor(wanted)));

  // The pulse first: whatever changes while the rest is read makes the next answer differ.
  const [pulse, othersPulse] = await Promise.all([getPulse(ctx, project.id), getPulse(ctx)]);
  const [timeline, kept, productPhotos, memberIds, { planPeriodEnd }] = await Promise.all([
    getTimeline(ctx, project.id, shown),
    listKeptPhotos(ctx, { projectId: project.id }),
    listPhotos(ctx, project.id),
    listMemberIds(ctx, project.id),
    getPlan(ctx.workspaceId),
  ]);
  // Reading the conversation can give back images that got stuck, which changes the balance.
  const credits = await getCreditBalance(ctx);

  const ids = new Set(memberIds);
  for (const item of timeline.items) {
    ids.add(item.userId);
    if (item.type === "event") ids.add(item.subjectUserId);
  }
  for (const photo of kept.photos) ids.add(photo.userId);
  const people = toPeople([...ids], await getMemberNames([...ids]), ctx.userId);

  return (
    <>
      <LiveUpdates pulse={pulse} projectId={project.id} othersPulse={othersPulse} />
      <ChatScreen
        key={project.id}
        projectId={project.id}
        name={project.name}
        canArchive={canManage(ctx, project)}
        me={ctx.userId}
        people={people}
        memberIds={memberIds}
        timeline={{ ...timeline, hasEarlier: timeline.hasEarlier && shown < TIMELINE_MAX }}
        earlierHref={`/chats/${project.id}?show=${shown + TIMELINE_STEP}`}
        kept={kept}
        productPhotos={productPhotos}
        credits={credits}
        moreImages={moreImages(planPeriodEnd)}
      />
      {search.people && (
        <PeopleDialog projectId={project.id}>
          <Suspense fallback={<Skeleton className="h-60" />}>
            <People ctx={ctx} project={project} />
          </Suspense>
        </PeopleDialog>
      )}
    </>
  );
}

async function People({ ctx, project }: { ctx: WorkspaceContext; project: ProjectSummary }) {
  const [people, invites] = await Promise.all([listPeople(ctx, project.id), getInvites(ctx, project.id)]);
  return (
    <PeopleList
      projectId={project.id}
      me={ctx.userId}
      people={people}
      invited={invites.emails}
      seats={invites.seats}
      canManage={canManage(ctx, project)}
      isAdmin={ctx.isAdmin}
    />
  );
}

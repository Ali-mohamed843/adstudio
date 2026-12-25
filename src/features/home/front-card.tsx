import { Lightbulb } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AvatarStack } from "@/components/ui/avatar";
import { buttonStyles } from "@/components/ui/button";
import { LocalTime } from "@/components/ui/local-time";
import { LAMP_IS_OPEN } from "@/config/lamp";
import { cn } from "@/lib/cn";
import type { People } from "@/lib/people";
import type { ProjectPreview } from "@/server/projects/projects";

/** With more chats than fit around the table, the list is the quicker way to an old one. */
const FITS_ON_THE_TABLE = 4;

type Props = { chat?: ProjectPreview; people: People; total: number };

/** Says what stands in front of the table, and opens it. Without a chat, that is the place for a new one. */
export function FrontCard({ chat, people, total }: Props) {
  if (!chat) {
    const isFirst = total === 0;
    return (
      <Card title={isFirst ? "Your studio is ready" : "Start a new chat"} href="/chats/new" action={isFirst ? "Start your first chat" : "New chat"} total={total}>
        <p>Add your product photo, bring in your team and ask for a scene.</p>
      </Card>
    );
  }
  const { id, name, photoCount, hasProduct, memberIds, last, updatedAt } = chat;
  return (
    <Card
      title={name}
      href={`/chats/${id}`}
      action="Open chat"
      lampHref={LAMP_IS_OPEN && hasProduct ? `/chats/${id}/light` : undefined}
      total={total}
    >
      {last && (
        <p className="line-clamp-1 lg:line-clamp-3">
          <b>{people[last.userId].name}:</b> {last.text}
        </p>
      )}
      <p className="mt-3 flex items-center gap-3 lg:mt-5">
        <AvatarStack people={memberIds.map((member) => people[member])} />
        <span>
          {photoCount} {photoCount === 1 ? "photo" : "photos"}, <LocalTime at={updatedAt} />
        </span>
      </p>
    </Card>
  );
}

type CardProps = { title: string; href: string; action: string; lampHref?: string; total: number; children: ReactNode };

function Card({ title, href, action, lampHref, total, children }: CardProps) {
  // The heading face is very wide: a long word needs the smaller size to stay in one piece.
  const isLong = title.length > 24 || title.split(/\s+/).some((word) => word.length > 8);
  return (
    <section
      aria-live="polite"
      className="pointer-events-none absolute inset-x-4 top-18 z-10 sm:inset-x-8 lg:inset-x-auto lg:top-[46%] lg:left-14 lg:w-[30vw] lg:max-w-110 lg:-translate-y-1/2 lg:text-lg"
    >
      <h2
        className={cn(
          "line-clamp-2 animate-tune display wrap-anywhere lg:line-clamp-4",
          isLong ? "text-[clamp(1.625rem,3vw,2.875rem)]" : "text-[clamp(2.375rem,4.7vw,4.5rem)]",
        )}
      >
        {title}
      </h2>
      <div className="mt-2.5 animate-rise lg:mt-5">{children}</div>
      <div className="mt-2 flex animate-rise flex-wrap gap-2.5 *:pointer-events-auto lg:mt-7.5">
        <Link href={href} className={buttonStyles("primary", "min-h-14.5 px-7.5 text-lg max-lg:hidden")}>
          {action}
        </Link>
        {/* The light is watched on a big screen, so a phone doesn't offer it. */}
        {lampHref && (
          <Link href={lampHref} className={buttonStyles("secondary", "min-h-14.5 px-6 text-lg max-lg:hidden")}>
            <Lightbulb className="size-5" aria-hidden />
            Phone lamp
          </Link>
        )}
        {total > FITS_ON_THE_TABLE && (
          <Link href="/chats/all" className={buttonStyles("secondary", "lg:min-h-14.5 lg:px-6 lg:text-lg")}>
            All chats
          </Link>
        )}
      </div>
    </section>
  );
}

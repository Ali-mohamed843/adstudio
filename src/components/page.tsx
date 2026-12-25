import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** The space around an ordinary page. The bottom leaves room for the dock on phones. */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("px-4 pt-6 pb-28 sm:px-8 md:pt-10 md:pb-14 lg:px-14", className)}>{children}</div>
  );
}

type HeadingProps = { title: string; note?: ReactNode; children?: ReactNode };

export function PageHeading({ title, note, children }: HeadingProps) {
  return (
    <header className="mb-8 flex flex-wrap items-center gap-4">
      <div className="min-w-0 flex-[1_1_16rem]">
        <h1 className="display text-[clamp(2.25rem,4.6vw,3.875rem)] wrap-anywhere">{title}</h1>
        {note && <p className="mt-2 text-lg">{note}</p>}
      </div>
      {children}
    </header>
  );
}

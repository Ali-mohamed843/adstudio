import { cn } from "@/lib/cn";

/** A warm light passing over an empty place. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "animate-shimmer rounded-photo bg-size-[300%_100%] bg-linear-100 from-sand from-35% via-cream via-50% to-sand to-65%",
        className,
      )}
    />
  );
}

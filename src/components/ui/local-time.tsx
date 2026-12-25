"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};
const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

/** "13:52" today, "12 Dec, 13:52" before. The server doesn't know the reader's time zone, so it leaves a gap. */
export function LocalTime({ at }: { at: Date }) {
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  const isToday = inBrowser && at.toDateString() === new Date().toDateString();
  return (
    <time dateTime={at.toISOString()} className="tabular-nums">
      {inBrowser ? (isToday ? clock.format(at) : `${day.format(at)}, ${clock.format(at)}`) : " "}
    </time>
  );
}

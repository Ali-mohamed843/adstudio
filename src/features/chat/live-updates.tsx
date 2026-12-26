"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const EVERY_MS = 4_000;
/** Other chats only change the list at the side of an open chat, so they can wait a little. */
const OTHERS_EVERY_MS = 30_000;

/** The answer now, or undefined when nobody could be asked: offline, or signed out in another tab. */
async function askPulse(projectId?: string): Promise<string | null | undefined> {
  try {
    const response = await fetch(`/api/pulse${projectId ? `?chat=${projectId}` : ""}`);
    if (!response.ok) return undefined;
    return ((await response.json()) as { pulse: string | null }).pulse;
  } catch {
    return undefined; // The next question finds out.
  }
}

/**
 * Keeps a shared screen up to date for everyone looking at it. It asks a small question and
 * reloads the page's data only when the answer differs from the one the page was made with.
 * Nothing is asked while the tab is hidden.
 *
 * On the list of chats `pulse` is about all of them. In an open chat it is about that chat,
 * and `othersPulse` about all of them, asked less often.
 */
export function LiveUpdates(props: { pulse: string | null; projectId?: string; othersPulse?: string | null }) {
  const { pulse, projectId, othersPulse } = props;
  const router = useRouter();
  useEffect(() => {
    let stopped = false;
    let asking = false;
    let othersAskedAt = Date.now();

    async function hasNews() {
      const now = await askPulse(projectId);
      if (now !== undefined && now !== pulse) return true;
      if (othersPulse === undefined || Date.now() - othersAskedAt < OTHERS_EVERY_MS) return false;
      othersAskedAt = Date.now();
      const others = await askPulse();
      return others !== undefined && others !== othersPulse;
    }
    async function ask() {
      if (asking || document.visibilityState !== "visible") return;
      asking = true;
      const isNew = await hasNews();
      asking = false;
      if (isNew && !stopped) router.refresh();
    }

    const timer = setInterval(ask, EVERY_MS);
    document.addEventListener("visibilitychange", ask);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ask);
    };
  }, [router, pulse, projectId, othersPulse]);
  return null;
}

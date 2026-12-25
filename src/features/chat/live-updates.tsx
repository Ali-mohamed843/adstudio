"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const EVERY_MS = 4000;

/**
 * Keeps a shared screen up to date for everyone looking at it. It asks a small question and
 * reloads the page's data only when the answer differs from the one the page was made with.
 * Nothing is asked while the tab is hidden.
 */
export function LiveUpdates({ pulse, projectId }: { pulse: string | null; projectId?: string }) {
  const router = useRouter();
  useEffect(() => {
    let stopped = false;
    let asking = false;
    async function ask() {
      if (asking || document.visibilityState !== "visible") return;
      asking = true;
      try {
        const response = await fetch(`/api/pulse${projectId ? `?chat=${projectId}` : ""}`);
        const answer = (await response.json()) as { pulse: string | null };
        if (!stopped && response.ok && answer.pulse !== pulse) router.refresh();
      } catch {
        // Offline, or signed out in another tab. The next question finds out.
      } finally {
        asking = false;
      }
    }
    const timer = setInterval(ask, EVERY_MS);
    document.addEventListener("visibilitychange", ask);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ask);
    };
  }, [router, pulse, projectId]);
  return null;
}

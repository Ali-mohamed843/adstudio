import { useEffect, useRef, useState } from "react";
import type { Headline } from "@/config/headline";
import { saveHeadlineAction } from "./actions";

const WAIT_MS = 700;

/** Saves shortly after the last change, and at once when the user leaves the screen. */
export function useAutosave(versionId: string, headline: Headline): "unchanged" | "saved" | "saving" | "failed" {
  const [settled, setSettled] = useState<{ headline: Headline; ok: boolean }>({ headline, ok: true });
  const unsaved = useRef<Headline | null>(null);
  const [first] = useState(headline);

  useEffect(() => {
    if (headline === first) return;
    unsaved.current = headline;
    const timer = setTimeout(async () => {
      unsaved.current = null;
      const ok = await saveHeadlineAction({ versionId, headline }).catch(() => false);
      setSettled({ headline, ok });
    }, WAIT_MS);
    return () => clearTimeout(timer);
  }, [versionId, headline, first]);

  useEffect(
    () => () => {
      if (unsaved.current) void saveHeadlineAction({ versionId, headline: unsaved.current }).catch(() => {});
      unsaved.current = null;
    },
    [versionId],
  );

  if (headline === first) return "unchanged";
  if (settled.headline !== headline) return "saving";
  return settled.ok ? "saved" : "failed";
}

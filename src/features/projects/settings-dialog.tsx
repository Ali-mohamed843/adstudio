"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { CHAT_NAME_MAX } from "@/config/chat";
import { archiveProjectAction, renameProjectAction } from "./actions";

const OFFLINE = "The change wasn’t confirmed. Check your connection and try again.";

type Props = { projectId: string; name: string; canArchive: boolean; onClose: () => void };

export function SettingsDialog({ projectId, name, canArchive, onClose }: Props) {
  const [draft, setDraft] = useState(name);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function rename(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    startTransition(async () => {
      const result = await renameProjectAction({ projectId, name: draft }).catch(() => null);
      if (result?.ok) onClose();
      else setError(result?.message ?? OFFLINE);
    });
  }

  // Success redirects, so only a failure comes back here.
  function archive() {
    startTransition(async () => {
      const result = await archiveProjectAction(projectId);
      if (result && !result.ok) setError(result.message);
    });
  }

  return (
    <Dialog title="Chat settings" onClose={onClose}>
      <form onSubmit={rename} noValidate className="mt-4 space-y-3">
        <TextField
          id="chat-name"
          label="Name"
          value={draft}
          maxLength={CHAT_NAME_MAX}
          autoComplete="off"
          error={error}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button type="submit" disabled={pending}>
          Save name
        </Button>
      </form>
      {canArchive && (
        <div className="mt-6 border-t-[1.5px] border-edge pt-5 pl-6">
          <p>
            {asking
              ? "Archive it for everyone? You can’t bring it back from the app yet."
              : "Finished here? Archiving takes the chat and its photos out of everyone’s lists."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {asking ? (
              <>
                <Button variant="secondary" disabled={pending} onClick={() => setAsking(false)}>
                  Keep the chat
                </Button>
                <Button variant="danger" disabled={pending} onClick={archive}>
                  {pending ? "Archiving" : "Archive for everyone"}
                </Button>
              </>
            ) : (
              <Button variant="secondary" onClick={() => setAsking(true)}>
                Archive chat
              </Button>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}

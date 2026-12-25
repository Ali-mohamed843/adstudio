"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { archiveProjectAction, renameProjectAction } from "./actions";
import { PROJECT_NAME_MAX } from "./schemas";

const OFFLINE = "The change wasn’t confirmed. Check your connection and try again.";

type Props = { projectId: string; name: string; canArchive: boolean };

export function ProjectHeading({ projectId, name, canArchive }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const archiveDialog = useRef<HTMLDialogElement>(null);

  function rename(event: FormEvent) {
    event.preventDefault();
    if (pending || draft === null) return;
    startTransition(async () => {
      const result = await renameProjectAction({ projectId, name: draft }).catch(() => null);
      if (!result?.ok) return setError(result?.message ?? OFFLINE);
      setError(undefined);
      setDraft(null);
    });
  }

  // Success redirects, so only a failure comes back here.
  function archive() {
    startTransition(async () => {
      const result = await archiveProjectAction(projectId);
      if (result && !result.ok) {
        archiveDialog.current?.close();
        setError(result.message);
      }
    });
  }

  if (draft !== null) {
    return (
      <form onSubmit={rename} noValidate className="flex max-w-2xl flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex-1">
          <TextField
            id="rename-project"
            label="Project name"
            value={draft}
            maxLength={PROJECT_NAME_MAX}
            autoFocus
            error={error}
            onChange={(event) => setDraft(event.target.value)}
          />
        </div>
        <div className="flex gap-2 sm:mt-6.5">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save name"}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setDraft(null);
              setError(undefined);
            }}
          >
            Cancel
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <h1 className="mr-auto min-w-0 text-3xl font-bold tracking-tight wrap-anywhere">{name}</h1>
      <Button variant="secondary" onClick={() => setDraft(name)}>
        Rename
      </Button>
      {canArchive && (
        <Button variant="secondary" onClick={() => archiveDialog.current?.showModal()}>
          Archive
        </Button>
      )}
      {error && (
        <p role="alert" className="w-full text-sm text-danger">
          {error}
        </p>
      )}
      <dialog
        ref={archiveDialog}
        aria-labelledby="archive-title"
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-panel bg-paper p-6 text-ink backdrop:bg-ink/50"
      >
        <h2 id="archive-title" className="text-xl font-bold">
          Archive this project?
        </h2>
        <p className="mt-2 text-ink-soft">
          It disappears from the project list for everyone in this workspace. You can’t bring it back from the app yet.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => archiveDialog.current?.close()}>
            Keep project
          </Button>
          <Button variant="danger" disabled={pending} onClick={archive}>
            {pending ? "Archiving…" : "Archive project"}
          </Button>
        </div>
      </dialog>
    </div>
  );
}

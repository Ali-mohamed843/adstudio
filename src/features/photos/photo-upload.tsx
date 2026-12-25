"use client";

import { ImageUp } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { Button } from "@/components/ui/button";
import { PHOTO_ACCEPT, PHOTO_LIMITS, PHOTO_MESSAGES } from "@/config/uploads";
import { cn } from "@/lib/cn";
import { confirmPhotoAction, startPhotoUploadAction } from "./actions";
import { sendFile, UploadRefusedError } from "./send-file";

type State =
  | { step: "idle"; error?: string }
  | { step: "uploading"; percent: number }
  | { step: "checking" }
  // The file arrived but the answer was lost, so only the check is repeated.
  | { step: "unconfirmed"; publicId: string };

export function PhotoUpload({ projectId }: { projectId: string }) {
  const [state, setState] = useState<State>({ step: "idle" });
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const busy = state.step === "uploading" || state.step === "checking";

  async function confirm(publicId: string) {
    setState({ step: "checking" });
    try {
      const result = await confirmPhotoAction({ projectId, publicId });
      setState({ step: "idle", error: result.ok ? undefined : result.message });
    } catch {
      setState({ step: "unconfirmed", publicId });
    }
  }

  async function upload(file: File | undefined) {
    if (!file || busy) return;
    if (!(file.type in PHOTO_LIMITS.types)) return setState({ step: "idle", error: PHOTO_MESSAGES.type });
    if (file.size > PHOTO_LIMITS.maxBytes) return setState({ step: "idle", error: PHOTO_MESSAGES.size });

    setState({ step: "uploading", percent: 0 });
    let publicId: string;
    try {
      const started = await startPhotoUploadAction(projectId);
      if (!started.ok) return setState({ step: "idle", error: started.message });
      publicId = started.upload.publicId;
      await sendFile(started.upload, file, (percent) => setState({ step: "uploading", percent }));
    } catch (cause) {
      const error =
        cause instanceof UploadRefusedError
          ? "The image storage refused this photo. Try another file. If that fails too, the storage account needs attention."
          : "The upload stopped. Check your connection and choose the photo again.";
      return setState({ step: "idle", error });
    }
    await confirm(publicId);
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    void upload(event.dataTransfer.files[0]);
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
      className={cn(
        "flex min-h-64 flex-col items-center justify-center gap-3 rounded-panel border-2 border-dashed border-ink-soft/50 p-6 text-center transition-colors",
        dragging && "border-cobalt bg-cobalt-wash",
      )}
    >
      <input
        ref={input}
        type="file"
        accept={PHOTO_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          void upload(event.target.files?.[0]);
          event.target.value = ""; // Lets the same file be chosen again after an error.
        }}
      />
      <div aria-live="polite" className="w-full max-w-xs">
        {state.step === "uploading" && (
          <>
            <p className="font-semibold">Uploading {state.percent}%</p>
            <progress value={state.percent} max={100} aria-label="Upload progress" className="mt-2 w-full accent-cobalt" />
          </>
        )}
        {state.step === "checking" && <p className="font-semibold">Checking the photo…</p>}
        {state.step === "unconfirmed" && (
          <p className="text-sm text-danger">The photo uploaded, but we couldn’t confirm it. Your file is kept.</p>
        )}
        {state.step === "idle" && state.error && <p className="text-sm text-danger">{state.error}</p>}
      </div>
      {state.step === "unconfirmed" ? (
        <Button onClick={() => confirm(state.publicId)}>Check again</Button>
      ) : (
        !busy && (
          <>
            <Button onClick={() => input.current?.click()}>
              <ImageUp className="size-5" aria-hidden />
              Upload product photo
            </Button>
            <p className="text-sm text-ink-soft">or drop it here. JPG, PNG or WebP, up to 10 MB.</p>
          </>
        )
      )}
    </div>
  );
}

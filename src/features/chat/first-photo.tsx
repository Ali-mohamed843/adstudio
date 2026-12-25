"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type DragEvent } from "react";
import { Button } from "@/components/ui/button";
import { PHOTO_ACCEPT } from "@/config/uploads";
import { createProjectAction } from "@/features/projects/actions";
import { usePhotoUpload } from "@/features/photos/use-photo-upload";
import { cn } from "@/lib/cn";

/** The start of a chat. Without a `projectId`, choosing a photo also creates the chat. */
export function FirstPhoto({ projectId }: { projectId?: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  // Kept for as long as this screen is open, so a second try finds the first chat.
  const requestId = useRef<string | null>(null);

  async function getProjectId() {
    if (projectId) return projectId;
    requestId.current ??= crypto.randomUUID();
    const result = await createProjectAction({ requestId: requestId.current });
    return result.ok ? result.projectId : null;
  }
  const { state, busy, upload, checkAgain } = usePhotoUpload(getProjectId, (id) => {
    if (!projectId) router.push(`/chats/${id}`);
  });

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    void upload(event.dataTransfer.files[0]);
  }

  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-5 px-5 py-8 text-center">
      <h2 className="max-w-xl animate-rise display text-[clamp(2rem,4.4vw,3.375rem)]">What are we shooting?</h2>
      <button
        type="button"
        disabled={busy}
        onClick={() => (state.step === "unconfirmed" ? checkAgain() : input.current?.click())}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
        className={cn(
          "relative grid aspect-square w-full max-w-75 animate-rise place-content-center place-items-center gap-3 overflow-hidden rounded-panel rounded-bl-sweep bg-paper p-6 text-ink outline-line transition-[scale,background-color] duration-300 ease-spring",
          dragging && "scale-105 bg-gold",
        )}
      >
        {busy ? (
          <>
            <span aria-hidden className="absolute inset-0 animate-scan border-t-3 border-tang bg-linear-to-b from-tang/40 to-transparent to-45%" />
            <span role="status" className="relative display text-3xl">
              {state.step === "uploading" ? `${state.percent}%` : "Checking"}
            </span>
          </>
        ) : (
          <>
            <span className="grid size-16 place-items-center rounded-full bg-tang text-night">
              <Plus className="size-7" aria-hidden />
            </span>
            <span className="text-[1.1875rem] font-semibold">
              {state.step === "unconfirmed" ? "Check the upload again" : "Add your product photo"}
            </span>
            <span>
              {state.step === "unconfirmed"
                ? "It arrived, but we couldn’t confirm it."
                : "JPG, PNG or WebP, up to 10 MB"}
            </span>
          </>
        )}
      </button>
      <input
        ref={input}
        type="file"
        accept={PHOTO_ACCEPT}
        className="hidden"
        onChange={(event) => {
          void upload(event.target.files?.[0]);
          event.target.value = ""; // Lets the same file be chosen again after an error.
        }}
      />
      {state.step === "idle" && state.error && (
        <p role="alert" className="max-w-md font-medium text-danger">
          {state.error}
        </p>
      )}
      <p className="max-w-md animate-rise">
        Use a sharp, well-lit photo with the label in view. Then say where it should be. Everyone you add sees each photo
        the moment it’s ready.
      </p>
      {!projectId && <StartWithoutPhoto getProjectId={getProjectId} />}
    </div>
  );
}

/** For people who want to add their team or talk first. */
function StartWithoutPhoto({ getProjectId }: { getProjectId: () => Promise<string | null> }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "starting" | "failed">("idle");
  async function start() {
    setState("starting");
    const id = await getProjectId().catch(() => null);
    if (id) router.push(`/chats/${id}?people=1`);
    else setState("failed");
  }
  return (
    <>
      <Button variant="secondary" disabled={state === "starting"} onClick={start}>
        {state === "starting" ? "Starting" : "Bring in people first"}
      </Button>
      {state === "failed" && (
        <p role="alert" className="font-medium text-danger">
          The chat couldn’t be started. Try again.
        </p>
      )}
    </>
  );
}

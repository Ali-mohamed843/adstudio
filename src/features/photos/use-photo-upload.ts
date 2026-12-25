"use client";

import { useState } from "react";
import { PHOTO_LIMITS, PHOTO_MESSAGES } from "@/config/uploads";
import { confirmPhotoAction, startPhotoUploadAction } from "./actions";
import { sendFile, UploadRefusedError } from "./send-file";

export type UploadState =
  | { step: "idle"; error?: string }
  | { step: "uploading"; percent: number }
  | { step: "checking" }
  // The file arrived but the answer was lost, so only the check is repeated.
  | { step: "unconfirmed"; publicId: string; projectId: string };

/**
 * One upload of a product photo, from the file to the checked photo in the chat.
 * `getProjectId` may create the chat first; it returns null when that didn't work.
 */
export function usePhotoUpload(getProjectId: () => Promise<string | null>, onDone?: (projectId: string) => void) {
  const [state, setState] = useState<UploadState>({ step: "idle" });
  const busy = state.step === "uploading" || state.step === "checking";

  async function confirm(projectId: string, publicId: string) {
    setState({ step: "checking" });
    try {
      const result = await confirmPhotoAction({ projectId, publicId });
      setState({ step: "idle", error: result.ok ? undefined : result.message });
      if (result.ok) onDone?.(projectId);
    } catch {
      setState({ step: "unconfirmed", publicId, projectId });
    }
  }

  async function upload(file: File | undefined) {
    if (!file || busy) return;
    if (!(file.type in PHOTO_LIMITS.types)) return setState({ step: "idle", error: PHOTO_MESSAGES.type });
    if (file.size > PHOTO_LIMITS.maxBytes) return setState({ step: "idle", error: PHOTO_MESSAGES.size });

    setState({ step: "uploading", percent: 0 });
    let publicId: string;
    let projectId: string | null;
    try {
      projectId = await getProjectId();
      if (!projectId) return setState({ step: "idle", error: "The chat couldn’t be started. Try again." });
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
    await confirm(projectId, publicId);
  }

  const checkAgain = () => state.step === "unconfirmed" && confirm(state.projectId, state.publicId);
  return { state, busy, upload, checkAgain };
}

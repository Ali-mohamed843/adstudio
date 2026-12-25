"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { SCENE_MAX } from "@/config/ads";
import { CREDITS_PER_IMAGE } from "@/config/plans";
import { editAdAction } from "@/features/generation/actions";

type Props = {
  projectId: string;
  /** The version the change starts from. */
  versionId: string;
  versionNumber: number;
  credits: number;
  /** Filled in when a failed change is tried again. */
  initialMessage?: string;
};

export function ChatForm({ projectId, versionId, versionNumber, credits, initialMessage = "" }: Props) {
  const router = useRouter();
  const [message, setMessage] = useState(initialMessage);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  // Kept after a lost answer, so sending the same message again cannot pay twice.
  const requestId = useRef<string | null>(null);
  const short = credits < CREDITS_PER_IMAGE;

  function change(value: string) {
    setMessage(value);
    setError(undefined);
    requestId.current = null; // Different words are a different request.
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    requestId.current ??= crypto.randomUUID();
    const input = { versionId, instruction: message, requestId: requestId.current };

    startTransition(async () => {
      try {
        const result = await editAdAction(input);
        if (!result.ok) return setError(result.message);
        requestId.current = null;
        router.push(`/projects/${projectId}/ads/${result.versionId}`);
      } catch {
        setError("We couldn’t confirm your message. Send it again; you won’t be charged twice.");
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-2 border-t border-edge p-4">
      <label htmlFor="message" className="text-sm font-semibold">
        Change version {versionNumber}
      </label>
      <textarea
        id="message"
        rows={3}
        value={message}
        maxLength={SCENE_MAX}
        placeholder="Make the light warmer and move the bottle to the left"
        onChange={(event) => change(event.target.value)}
        className="block w-full rounded-control border border-edge p-3 placeholder:text-ink-soft"
      />
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || short}>
          {pending ? "Sending…" : "Send"}
        </Button>
        <p className="text-sm text-ink-soft">
          {short ? "The workspace has no credits left." : `Makes a new version for ${CREDITS_PER_IMAGE} credit.`}
        </p>
      </div>
    </form>
  );
}

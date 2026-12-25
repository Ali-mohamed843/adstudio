"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { createProjectAction } from "./actions";
import { PROJECT_NAME_MAX } from "./schemas";

export function CreateProjectForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  // One id per intent. It survives a failed attempt so a retry cannot create a second project.
  const requestId = useRef<string | null>(null);

  function changeName(value: string) {
    setName(value);
    setError(undefined);
    requestId.current = null; // A different name is a different project.
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    requestId.current ??= crypto.randomUUID();
    const input = { name, requestId: requestId.current };

    startTransition(async () => {
      try {
        const result = await createProjectAction(input);
        if (!result.ok) return setError(result.message);
        changeName("");
        router.push(`/projects/${result.projectId}`);
      } catch {
        setError("The project wasn’t confirmed. Check your connection and try again; you won’t get a duplicate.");
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-start">
      <div className="flex-1">
        <TextField
          id="project-name"
          label="New project"
          placeholder="Summer sunscreen launch"
          value={name}
          maxLength={PROJECT_NAME_MAX}
          autoComplete="off"
          error={error}
          onChange={(event) => changeName(event.target.value)}
        />
      </div>
      <Button type="submit" disabled={pending} className="sm:mt-6.5">
        {pending ? "Creating…" : "Create project"}
      </Button>
    </form>
  );
}

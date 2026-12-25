import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** Text inputs and selects share this look. */
export const inputStyles =
  "min-h-13.5 w-full rounded-control bg-paper px-4.5 text-base text-ink outline-soft placeholder:text-ink-soft aria-invalid:shadow-[inset_0_0_0_2px_var(--color-danger)]";

type TextFieldProps = ComponentProps<"input"> & { id: string; label: string; error?: string };

export function TextField({ id, label, error, className, ...props }: TextFieldProps) {
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={cn(inputStyles, className)}
        {...props}
      />
      {error && (
        <p id={errorId} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

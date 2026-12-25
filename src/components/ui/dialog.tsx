"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

type Props = { title: string; onClose: () => void; children: ReactNode };

/** Open for as long as it is rendered. The browser keeps the focus inside and closes it on Escape. */
export function Dialog({ title, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="dialog-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close(); // The dark area around it.
      }}
      className="m-auto w-[min(32.5rem,calc(100vw-2rem))] animate-pop rounded-panel rounded-bl-[5rem] bg-cream text-ink backdrop:bg-night/70"
    >
      <div className="p-6 sm:p-7">
        <div className="flex items-start gap-3">
          <h2 id="dialog-title" className="display min-w-0 flex-1 text-[1.75rem]">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
            className="grid size-11 shrink-0 place-items-center rounded-full outline-line hover:bg-tang/15"
          >
            <X className="size-4.5" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

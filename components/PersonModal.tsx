"use client";

import { useEffect, useRef } from "react";
import { lifespan, type Person } from "@/lib/family";

export default function PersonModal({
  person,
  onClose,
}: {
  person: Person;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  // Close on Escape; move focus into the dialog on open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const span = lifespan(person);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="person-modal-title"
      // Overlay click closes; clicks inside the panel are stopped below.
      onMouseDown={onClose}
    >
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-[1px]" />
      <div
        className="branch-in relative w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button
          ref={closeRef}
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full font-mono text-ink-soft transition-colors hover:bg-line/40"
        >
          ✕
        </button>

        <h2
          id="person-modal-title"
          className="pr-8 font-serif text-2xl leading-tight text-ink"
        >
          {person.name}
        </h2>

        {person.partner && (
          <p className="mt-1 font-serif text-base italic text-ink-soft">
            &amp; {person.partner}
          </p>
        )}

        {span && (
          <p className="mt-3 font-mono text-sm tracking-wide text-accent">
            {span}
          </p>
        )}

        {person.note ? (
          <p className="mt-4 border-t border-line pt-4 font-serif text-[1.05rem] leading-relaxed text-ink">
            {person.note}
          </p>
        ) : (
          <p className="mt-4 border-t border-line pt-4 font-mono text-sm text-ink-soft">
            No note recorded.
          </p>
        )}
      </div>
    </div>
  );
}

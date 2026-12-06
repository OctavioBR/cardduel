import { useEffect, useId, useRef, useState } from "react";
import copy from "../strings/en.json";

/**
 * The last action as a status line. Pressing it opens the Action History: the last actions
 * either player took, newest first. Escape or a press outside closes it.
 */
export function ActionHistory({ actions }: { actions: readonly string[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="action-history" ref={ref}>
      <div role="status" data-testid="last-action">
        <button
          type="button"
          ref={buttonRef}
          className="last-action"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen(!open)}
        >
          {actions[0]}
        </button>
      </div>
      {open ? (
        <section
          className="action-history-popup"
          id={listId}
          aria-label={copy.actionHistory}
          data-testid="action-history"
        >
          <h3>{copy.actionHistory}</h3>
          <ol>
            {actions.map((text, i) => (
              // The list only grows at its head, so position plus text is stable enough.
              // biome-ignore lint/suspicious/noArrayIndexKey: the same text can repeat.
              <li key={`${actions.length - i}-${text}`}>{text}</li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}

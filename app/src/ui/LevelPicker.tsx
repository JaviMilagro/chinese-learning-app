import { useEffect, useId, useRef, useState } from "react";
import { lockHint } from "../lib/format";
import { byId, levelState, levels } from "../lib/levels";
import styles from "./LevelPicker.module.css";

// Every level, with what the learner can do with each (docs/code-standards.md
// §1). A button that opens a list of buttons; a browser's own list cannot
// answer a tap on a locked level. For learners who have finished onboarding.
export function LevelPicker({
  highestUnlockedLevel,
  value,
  onChange,
  onLocked,
}: {
  highestUnlockedLevel: number;
  value: number;
  onChange: (level: number) => void;
  // The screen says how to unlock it.
  onLocked: (level: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const picker = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useId();
  const outside = (target: EventTarget | null) =>
    target instanceof Node && !picker.current?.contains(target);

  useEffect(() => {
    if (!open) return;
    const tapped = (event: MouseEvent) => {
      if (picker.current?.contains(event.target as Node)) return;
      setOpen(false);
      // Back to the button, unless the tap went to another control.
      if (document.activeElement === document.body) button.current?.focus();
    };
    const pressed = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // A sheet around the picker stays open: Escape is spent here.
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("click", tapped);
    document.addEventListener("keydown", pressed, true);
    return () => {
      document.removeEventListener("click", tapped);
      document.removeEventListener("keydown", pressed, true);
    };
  }, [open]);

  function pick(level: number) {
    const state = levelState(level, highestUnlockedLevel);
    if (state === "coming_later") return;
    setOpen(false);
    button.current?.focus();
    if (state === "locked") onLocked(level);
    else if (level !== value) onChange(level);
  }

  return (
    <div
      ref={picker}
      onBlur={(event) => {
        // Tabbed away.
        if (outside(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        className={styles.picker}
        aria-label={`HSK level: ${byId(value).label}`}
        aria-expanded={open}
        aria-controls={open ? list : undefined}
        onClick={() => {
          setOpen(!open);
        }}
      >
        {byId(value).label} <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <ul id={list} className={styles.list}>
          {levels.map(({ id, label }) => {
            const state = levelState(id, highestUnlockedLevel);
            return (
              <li key={id}>
                <button
                  type="button"
                  className={styles.level}
                  data-state={state}
                  aria-current={id === value}
                  aria-disabled={state === "coming_later"}
                  onClick={() => {
                    pick(id);
                  }}
                >
                  <span>
                    {label}
                    {id === value && <span aria-hidden="true"> ✓</span>}
                  </span>{" "}
                  {state !== "selectable" && (
                    <span className={styles.hint}>
                      {lockHint(id, highestUnlockedLevel)}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

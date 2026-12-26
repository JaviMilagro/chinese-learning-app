import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { CONTENT_MAX_LEVEL } from "../lib/config";
import { COMING_LATER } from "../lib/format";
import { byId, find, levelState, levels } from "../lib/levels";
import { Chevron } from "./Chevron";
import styles from "./LevelPicker.module.css";

const outside = (container: Node | null, target: EventTarget | null) =>
  target instanceof Node && !container?.contains(target);

// The levels that have content, each open or locked, and one line for those that
// come later (docs/code-standards.md §1). A button that opens a list of buttons;
// a browser's own list cannot answer a tap on a locked level. For learners who
// have finished onboarding.
export function LevelPicker({
  highestUnlockedLevel,
  value,
  onChange,
  onLocked,
}: {
  highestUnlockedLevel: number;
  value: number;
  onChange: (level: number) => void;
  // The screen says how to unlock it, with `lockHint`.
  onLocked: (level: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const picker = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useId();
  const rows = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!open) return;
    const tapped = (event: MouseEvent) => {
      if (!outside(picker.current, event.target)) return;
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

  // The list keeps to the screen: below the button, or above it when there is
  // more room there, and scrolls what does not fit.
  useLayoutEffect(() => {
    const element = rows.current;
    const opener = button.current;
    if (!open || !element || !opener) return;
    const { top, bottom, height, left, width } = opener.getBoundingClientRect();
    // In a dialog the list scrolls with what is around it, under its button.
    const around = opener.closest("[data-scroller]");
    if (around) {
      const bounds = around.getBoundingClientRect();
      element.style.maxHeight = `min(60dvh, ${String(bounds.height - height - 12)}px)`;
      if (left + width / 2 < bounds.left + bounds.width / 2)
        element.style.margin = "6px auto 0 0";
      element.scrollIntoView({ block: "nearest" });
      return;
    }
    const below = innerHeight - bottom - 12;
    const above = top - 12;
    const up = element.scrollHeight > below && above > below;
    element.style.maxHeight = `min(60dvh, ${String(up ? above : below)}px)`;
    element.style.transform = up
      ? `translateY(calc(-100% - ${String(height + 12)}px))`
      : "";
  }, [open]);

  const later = find(CONTENT_MAX_LEVEL + 1);

  function pick(level: number) {
    const state = levelState(level, highestUnlockedLevel);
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
        if (outside(picker.current, event.relatedTarget)) setOpen(false);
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
        {byId(value).label}
        <Chevron />
      </button>
      {open && (
        <ul
          ref={rows}
          id={list}
          className={styles.list}
          data-popup
          // A tap between the rows or on the quiet line keeps the focus here,
          // so the list stays open and Escape still closes only the list.
          tabIndex={-1}
        >
          {levels.slice(0, CONTENT_MAX_LEVEL).map(({ id, label }) => {
            const state = levelState(id, highestUnlockedLevel);
            return (
              <li key={id}>
                <button
                  type="button"
                  className={styles.level}
                  data-state={state}
                  aria-current={id === value}
                  onClick={() => {
                    pick(id);
                  }}
                >
                  {state === "locked" && (
                    <svg
                      aria-hidden="true"
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      className={styles.lock}
                    >
                      <rect x="5" y="11" width="14" height="10" rx="2" />
                      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                    </svg>
                  )}
                  {label}
                  {state === "locked" && " · Locked"}
                  {id === value && <span aria-hidden="true"> ✓</span>}
                </button>
              </li>
            );
          })}
          {later && (
            <li className={styles.later}>
              {later.label} and above · {COMING_LATER}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

import { useEffect, useRef } from "react";
import { tapCounts } from "../lib/once";

// How long a dialog takes to be read.
export const SETTLE_MS = 500;

// For what a stray press must not answer: a press counts only if it began once
// this had been on screen for a moment, and is not the second of a double tap.
export function useSettled() {
  const from = useRef(Infinity);
  const began = useRef<number>(null);
  useEffect(() => {
    from.current = performance.now() + SETTLE_MS;
  }, []);
  return {
    press: () => {
      began.current = performance.now();
    },
    counts: (clicks: number) => {
      const at = began.current ?? performance.now();
      began.current = null;
      return clicks < 2 && at >= from.current;
    },
  };
}

// The second click of a double tap that closed a sheet would press what was
// under it.
export function swallowSecondClick() {
  const swallow = (event: MouseEvent) => {
    if (tapCounts(event.detail)) return;
    event.preventDefault();
    event.stopPropagation();
  };
  // The timer can outlive the page it was set on, as between two tests, where
  // `document` is no more: it keeps its own.
  const page = document;
  page.addEventListener("click", swallow, true);
  setTimeout(() => {
    page.removeEventListener("click", swallow, true);
  }, SETTLE_MS);
}

import { useEffect, useRef } from "react";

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

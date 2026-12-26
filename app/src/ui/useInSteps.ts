// A long list comes in two steps: enough rows to fill a screen, then the rest, or
// a list of a thousand takes long to show on a slow phone. Its rows also take
// the longList class of shared.module.css.

import { useDeferredValue } from "react";

const FIRST_ROWS = 30;

// `atOnce`: every row is needed at once, as when coming back to one of them.
export function useInSteps<T>(rows: readonly T[], atOnce = false) {
  const whole = useDeferredValue(true, atOnce);
  return whole ? rows : rows.slice(0, FIRST_ROWS);
}

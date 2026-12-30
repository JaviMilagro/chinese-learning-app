// Used by tests only.

import { fireEvent } from "@testing-library/react";
import { beforeEach, vi } from "vitest";

// The clicks a test makes by other means are timed by the real clock, which
// passes any small number once a file has run for a while. So a test's taps are
// counted from a moment far after it, and after those of the tests before.
const APART = 1e9;
let from = APART;
beforeEach(() => {
  from += APART;
});

// A finger's tap `at` milliseconds into the test's own time, counted as the
// first of a row, as a phone may (lib/once). It leaves a mouse behind it for what
// the test does next.
export function fingerTap(element: Element, at: number) {
  const now = vi.spyOn(performance, "now").mockReturnValue(from + at);
  fireEvent.pointerDown(element, { pointerType: "touch" });
  fireEvent.click(element, { detail: 1 });
  fireEvent.pointerDown(element, { pointerType: "mouse" });
  now.mockRestore();
}

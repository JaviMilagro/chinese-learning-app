// Used by tests only.

import { fireEvent } from "@testing-library/react";
import { vi } from "vitest";

// A finger's tap at a moment of the clock, counted as the first of a row, as a
// phone may (lib/once). It leaves a mouse behind it for what the test does next.
export function fingerTap(element: Element, at: number) {
  const now = vi.spyOn(performance, "now").mockReturnValue(at);
  fireEvent.pointerDown(element, { pointerType: "touch" });
  fireEvent.click(element, { detail: 1 });
  fireEvent.pointerDown(element, { pointerType: "mouse" });
  now.mockRestore();
}

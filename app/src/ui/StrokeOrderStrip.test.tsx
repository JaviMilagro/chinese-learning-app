// docs/writing.md §7, stroke-order strip layout.

import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { StrokeOrderStrip } from "./StrokeOrderStrip";

const strokes = (n: number) =>
  Array.from({ length: n }, (_, i) => `M ${String(i)} 0`);

test.each([
  [2, 5],
  [7, 7],
  [8, 8],
  [9, 5],
  [15, 8],
  [20, 8],
])("%i strokes stand in %i columns", (n, columns) => {
  render(<StrokeOrderStrip strokes={strokes(n)} done={0} />);
  expect(screen.getByRole("img").style.gridTemplateColumns).toBe(
    `repeat(${String(columns)}, 1fr)`,
  );
});

test("each step marks its newest stroke, and says how far it is", () => {
  render(<StrokeOrderStrip strokes={strokes(3)} done={1} />);
  const steps = Array.from(screen.getByRole("img").children);
  expect(steps.map((step) => step.getAttribute("data-state"))).toEqual([
    "done",
    "next",
    "to come",
  ]);
  expect(
    steps.map((step) =>
      Array.from(step.querySelectorAll("path"), (path) =>
        path.getAttribute("data-new"),
      ),
    ),
  ).toEqual([["true"], ["false", "true"], ["false", "false", "true"]]);
});

// The shared buttons take no second tap of a double tap, where every tap of a
// finger counts as the first (lib/once).

import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { QuizOption } from "./QuizOption";
import { RatingBar } from "./RatingBar";

afterEach(() => {
  vi.restoreAllMocks();
});

function tap(name: RegExp, at: number) {
  vi.spyOn(performance, "now").mockReturnValue(at);
  const button = screen.getByRole("button", { name });
  fireEvent.pointerDown(button, { pointerType: "touch" });
  fireEvent.click(button, { detail: 1 });
}

test("a rating takes no second tap", () => {
  const rate = vi.fn();
  render(
    <RatingBar days={{ again: 0, hard: 1, good: 3, easy: 7 }} onRate={rate} />,
  );
  tap(/^Good/, 1000);
  tap(/^Good/, 1150);
  expect(rate).toHaveBeenCalledTimes(1);
  tap(/^Easy/, 1400);
  expect(rate).toHaveBeenLastCalledWith("easy");
});

test("an answer takes no second tap", () => {
  const pick = vi.fn();
  render(<QuizOption letter="A" text="tea" chosen={false} onPick={pick} />);
  tap(/tea/, 5000);
  tap(/tea/, 5150);
  expect(pick).toHaveBeenCalledTimes(1);
  tap(/tea/, 5400);
  expect(pick).toHaveBeenCalledTimes(2);
});

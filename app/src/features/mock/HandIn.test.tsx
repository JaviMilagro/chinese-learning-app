// The end of a mock: it is stored to be sent, and its result takes the screen's
// place (docs/test-me.md §6).

import { act, fireEvent, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { button } from "../../lib/test-media";
import { paperOf } from "./paper";
import { begin, request, type Session } from "./session";
import { testForm } from "./testPaper";
import { showMock } from "./testScreen";

const submit = vi.hoisted(() => vi.fn());
vi.mock("../../data/functions", () => ({ submitMock: submit }));

const paper = paperOf(testForm);
const over = (timeUp?: true): Session => ({
  ...begin(paper, "id-1", "paper"),
  stage: timeUp ? { at: "done", timeUp } : { at: "done" },
});
const RESULT = "/test/mock/results/id-1";

beforeEach(() => {
  submit.mockReset();
  submit.mockResolvedValue(undefined);
  history.replaceState(null, "", "/test/mock/full");
});

async function open(session = over()) {
  const held = showMock(paper, session);
  await act(async () => {});
  return held;
}

test("it is stored once, the copy dropped, and the result takes its place", async () => {
  const entries = history.length;
  const held = await open();
  expect(submit).toHaveBeenCalledTimes(1);
  expect(submit).toHaveBeenCalledWith(request(paper, over()));
  expect(held.current).toBeNull();
  expect(location.pathname).toBe(RESULT);
  expect(history.length).toBe(entries);
});

test("nothing is dropped or left before it is stored", async () => {
  submit.mockReturnValue(new Promise(() => {}));
  const held = await open({ ...over(), resultId: "id-2" });
  expect(held.current).not.toBeNull();
  expect(location.pathname).toBe("/test/mock/full");
});

test("where the clock ended it, that is said before the result", async () => {
  const held = await open(over(true));
  expect(screen.getByRole("alert").textContent).toBe(
    "Time’s up. Your answers were handed in.",
  );
  expect(submit).toHaveBeenCalledTimes(1);
  expect(held.current).toBeNull();
  expect(location.pathname).toBe("/test/mock/full");
  fireEvent.click(button("See your result"));
  expect(location.pathname).toBe(RESULT);
});

test("a mock that could not be stored is kept, and tried again", async () => {
  submit.mockRejectedValueOnce(new Error("full"));
  const held = await open();
  expect(screen.getByRole("alert").textContent).toBe(
    "This mock could not be saved on this device.",
  );
  expect(held.current).not.toBeNull();
  fireEvent.click(button("Try again"));
  await act(async () => {});
  expect(submit).toHaveBeenCalledTimes(2);
  expect(held.current).toBeNull();
  expect(location.pathname).toBe(RESULT);
});

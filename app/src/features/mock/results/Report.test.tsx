// The score report in every state (docs/test-me.md §7, §10).

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import type { TestResult } from "../../../data/results";
import { Report } from "./Report";

afterEach(cleanup);

const result = (changed: Partial<TestResult> = {}): TestResult => ({
  id: "one",
  mode: "mock",
  level: 3,
  status: "final",
  createdAt: "",
  totalItems: 70,
  correctItems: 40,
  missed: [],
  skills: null,
  asked: null,
  length: "full",
  delivery: "paper",
  formId: "hsk3-full-1",
  sections: [
    { id: "L", score: 80 },
    { id: "R", score: 70 },
    { id: "W", score: 40 },
  ],
  parts: [
    { id: "L1", correct: 8, items: 10 },
    { id: "W1", correct: 2, items: 5 },
  ],
  total: 190,
  passed: true,
  band: null,
  ...changed,
});
const marking = result({
  status: "marking",
  total: null,
  passed: null,
  sections: [
    { id: "L", score: 80 },
    { id: "R", score: 70 },
  ],
});

function show(props: Partial<Parameters<typeof Report>[0]> = {}) {
  const retry = vi.fn();
  const done = vi.fn();
  render(
    <MemoryRouter>
      <Report
        result={result()}
        marking="running"
        online
        onRetry={retry}
        onDone={done}
        {...props}
      />
    </MemoryRouter>,
  );
  return { retry, done };
}
const main = () => document.body.textContent;

test("a passed full mock says the estimate, the verdict and what is open", () => {
  show();
  expect(main()).toContain("HSK 3 · Full mock");
  expect(main()).toContain("Estimated score 190 / 300");
  expect(main()).toContain("HSK 3 pass mark: 180 / 300.");
  expect(screen.getByText("Passed")).toBeTruthy();
  expect(main()).toContain("HSK 4 is open. HSK 4 and above · Coming later.");
  expect(main()).toContain("Writing 40 / 100");
});

test("a next level with lessons is only said to be open", () => {
  show({ result: result({ level: 2 }) });
  expect(screen.getByText("HSK 3 is open.")).toBeTruthy();
});

test.each([
  ["a mock not passed", { total: 179, passed: false }, "1 pt to pass"],
  ["a mini mock", { length: "mini" as const }, "Passed"],
])("%s opens no level", (_name, changed, verdict) => {
  show({ result: result(changed) });
  expect(screen.getByText(verdict)).toBeTruthy();
  expect(main()).not.toContain("is open");
});

test("the parts are named, and Writing is one score", () => {
  show();
  fireEvent.click(screen.getByRole("button", { name: "Part breakdown" }));
  expect(main()).toContain("Listening · picture match 8 / 10");
  expect(main()).not.toContain("2 / 5");
});

test.each([
  ["running", true, "Writing is being marked…", false],
  ["failed", true, "Writing could not be marked yet.", true],
  ["capped", true, "Today's markings are used up.", false],
  ["failed", false, "Writing can be marked when you're back online.", false],
] as const)(
  "while Writing waits (%s, online %s) no total is shown",
  (state, online, said, again) => {
    const { retry } = show({ result: marking, marking: state, online });
    expect(screen.getByRole("status").textContent).toContain(said);
    expect(main()).toContain("80 / 100");
    expect(main()).not.toContain("Estimated score");
    const button = screen.queryByRole("button", { name: "Try again" });
    expect(button !== null).toBe(again);
    if (button) {
      fireEvent.click(button, { detail: 1 });
      fireEvent.click(button, { detail: 2 });
      expect(retry).toHaveBeenCalledTimes(1);
    }
  },
);

test.each([
  [true, "Saved on this phone. Sending your answers…"],
  [false, "Your results will be ready when you're back online."],
])("a mock still to be sent says so (online %s)", (online, said) => {
  show({ result: "waiting", online });
  expect(screen.getByRole("status").textContent).toContain(said);
});

test("a result that is not there says so, and Done leaves", () => {
  const { done } = show({ result: null });
  expect(screen.getByText("This result could not be found.")).toBeTruthy();
  const button = screen.getByRole("button", { name: "Done" });
  fireEvent.click(button, { detail: 1 });
  fireEvent.click(button, { detail: 2 });
  expect(done).toHaveBeenCalledTimes(1);
});

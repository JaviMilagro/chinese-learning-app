// The score report in every state (docs/test-me.md §7, §10).

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import type { TestResult } from "../../../data/results";
import { partName } from "./partNames";
import { Report } from "./Report";
import { scoreTone, verdictTone } from "../../../lib/theme";
import { byId } from "../../../lib/levels";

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
  const review = vi.fn();
  const done = vi.fn();
  const report = (changed: typeof props) => (
    <MemoryRouter>
      <Report
        result={result()}
        marking="marking"
        online
        onRetry={retry}
        onReview={review}
        onDone={done}
        {...props}
        {...changed}
      />
    </MemoryRouter>
  );
  const { rerender } = render(report({}));
  const change = (changed: typeof props) => {
    rerender(report(changed));
  };
  return { retry, review, done, change };
}
const main = () => document.body.textContent;

test("a passed full mock says the estimate, the verdict and what is open", () => {
  show();
  expect(main()).toContain("HSK 3 · Full mock");
  expect(main()).toContain("Estimated score 190 / 300");
  expect(main()).toContain("HSK 3 pass mark: 180 / 300.");
  expect(screen.getByText("Passed")).toBeTruthy();
  expect(main()).toContain(
    "Your pass is kept. HSK 4 opens when its lessons arrive.",
  );
  expect(main()).not.toContain("HSK 4 is open");
  expect(main()).toContain("Writing 40 / 100");
});

test("a next level with lessons is only said to be open", () => {
  show({ result: result({ level: 2 }) });
  expect(screen.getByText("HSK 3 is open.")).toBeTruthy();
});

test.each([
  ["a mock not passed", { total: 179, passed: false }, "1 pt to pass"],
  ["one stored as not passed", { total: 190, passed: false }, "Not passed"],
])("%s opens no level and says nothing of one", (_name, changed, verdict) => {
  show({ result: result(changed) });
  expect(screen.getByText(verdict)).toBeTruthy();
  expect(main()).not.toMatch(/is open|next level|is kept/);
});

test("the verdict is the stored one, whatever the line says today", () => {
  show({ result: result({ total: 170, passed: true }) });
  expect(screen.getByText("Passed")).toBeTruthy();
});

test("a passed mini mock says it opens nothing", () => {
  show({ result: result({ length: "mini" }) });
  expect(main()).toContain("HSK 3 · Mini mock");
  expect(main()).toContain("Only a full mock opens the next level.");
  expect(main()).not.toMatch(/is open|is kept/);
});

test("a level with no pass line has no verdict", () => {
  show({ result: result({ level: 7, passed: null }) });
  expect(main()).not.toMatch(/Passed|Not passed|to pass|Band estimate/);
});

const toneOf = (element: Element | null | undefined) =>
  (element as HTMLElement).style.getPropertyValue("--tone-text");

test("the verdict and each section are coloured against the pass line", () => {
  show({ result: result({ passed: false, total: 179 }) });
  const { exam } = byId(3);
  expect(toneOf(screen.getByText("1 pt to pass"))).toBe(
    verdictTone(false).text,
  );
  const rows = screen.getAllByRole("listitem");
  expect(toneOf(rows[0])).toBe(scoreTone(80, exam).text);
  expect(toneOf(rows[2])).toBe(scoreTone(40, exam).text);
  expect(scoreTone(80, exam).text).not.toBe(scoreTone(40, exam).text);
});

test.each([
  [1, "L2", "Listening · replies"],
  [1, "R3", "Reading · word bank"],
  [2, "L2", "Listening · picture match"],
  [2, "R3", "Reading · replies"],
  [3, "L1", "Listening · picture match"],
  [3, "R3", "Reading · ★ questions"],
  [4, "L1", "Listening"],
  [4, "R2", "Reading"],
])("part %i %s is named %s", (level, id, name) => {
  expect(partName(level, id)).toBe(name);
});

// The screen as it is rendered again with what comes next.
function page(state: TestResult | "waiting") {
  return (
    <MemoryRouter>
      <Report
        result={state}
        marking="marking"
        online
        onRetry={vi.fn()}
        onReview={vi.fn()}
        onDone={vi.fn()}
      />
    </MemoryRouter>
  );
}

test("one line stays through the changes and ends by saying the result", () => {
  const { rerender } = render(page("waiting"));
  const line = screen.getByRole("status");
  expect(line.textContent).toContain("as soon as we can reach the server");
  rerender(page(marking));
  expect(line.textContent).toBe("Writing is being marked…");
  rerender(page(result()));
  expect(screen.getByRole("status")).toBe(line);
  // The score is met once: the focus moves to it, and the line says no more.
  expect(line.textContent).toBe("");
  expect(document.activeElement).toBe(
    screen.getByRole("region", { name: "Estimated score 190 / 300 Passed" }),
  );
});

test("a score that was there on arrival leaves the focus alone", () => {
  show();
  expect(document.activeElement).not.toBe(
    screen.getByRole("region", { name: "Estimated score 190 / 300 Passed" }),
  );
});

test("a used-up cap says when, and offers no button", () => {
  show({
    result: marking,
    marking: "capped",
    resetsAt: "2026-03-02T00:00:00+00:00",
  });
  expect(screen.getByRole("status").textContent).toMatch(
    /can be marked from \w+,? \d+:\d\d/,
  );
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
});

test.each([
  [
    "failed",
    "Writing could not be marked yet. Your total and result appear once it is marked.",
  ],
  [
    "closed",
    "Writing cannot be marked now. Your total and result appear once it is marked. Open this report again later.",
  ],
] as const)(
  "a marking that %s is said once on the screen, in the card",
  (state, text) => {
    show({ result: marking, marking: state });
    expect(screen.getByText(text)).toBeTruthy();
    // The line above is only read out, and keeps its room.
    expect(screen.getByRole("status").className).toContain("silent");
    expect(screen.getByRole("status").className).not.toContain("unseen");
  },
);

test("offline, a failed marking says when it can be made", () => {
  show({ result: marking, marking: "failed", online: false });
  expect(screen.getByRole("status").className).not.toContain("silent");
  expect(main()).toContain(
    "Your total and result appear once Writing is marked.",
  );
});

test("Try again leaves the focus on the line that says what happens", () => {
  show({ result: marking, marking: "failed" });
  fireEvent.click(screen.getByRole("button", { name: "Try again" }), {
    detail: 1,
  });
  expect(document.activeElement).toBe(screen.getByRole("status"));
});

test.each(["failed", "closed"] as const)(
  "after Try again a marking that %s takes the focus into the card",
  (state) => {
    const { change } = show({ result: marking, marking: "failed" });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }), {
      detail: 1,
    });
    change({ marking: "asked" });
    change({ marking: state });
    expect(document.activeElement).toBe(
      screen.getByText(/Your total and result appear once it is marked/),
    );
  },
);

test("the parts are named, and Writing is one score", () => {
  show();
  fireEvent.click(screen.getByRole("button", { name: "Part breakdown" }));
  expect(main()).toContain("Listening · picture match 8 / 10");
  expect(main()).not.toContain("2 / 5");
});

test.each([
  ["asked", true, "Writing is being marked…", false],
  ["marking", true, "Writing is being marked…", false],
  ["failed", true, "Writing could not be marked yet.", true],
  ["capped", true, "Today's markings are used up.", false],
  ["overdue", true, "Today's markings are used up.", true],
  ["free", true, "Writing can be marked now.", true],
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
  [true, "Your answers are sent as soon as we can reach the server."],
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

test("what was missed is one button away, and only when there is some", () => {
  const missed = [{ itemId: "one", answer: null }];
  const { review } = show({ result: result({ missed }) });
  const button = screen.getByRole("button", { name: "Items missed · 1" });
  fireEvent.click(button, { detail: 2 });
  expect(review).not.toHaveBeenCalled();
  fireEvent.click(button, { detail: 1 });
  expect(review).toHaveBeenCalledTimes(1);
  cleanup();
  show();
  expect(screen.queryByRole("button", { name: /Items missed/ })).toBeNull();
});

test("a score that arrives straight from waiting takes the focus", () => {
  const { rerender } = render(page("waiting"));
  rerender(page(result()));
  expect(document.activeElement).toBe(
    screen.getByRole("region", { name: "Estimated score 190 / 300 Passed" }),
  );
});

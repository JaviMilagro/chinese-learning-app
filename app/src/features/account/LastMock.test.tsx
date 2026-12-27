// The last mock on the profile (docs/account.md §3.4 and §8), in each state.

import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import type { TestResult } from "../../data/results";
import { colors, verdictTone } from "../../lib/theme";
import { LastMock } from "./LastMock";
import { connection } from "./testing";

// Papers of HSK 1 and 2 only, whatever the repository holds.
vi.mock("../../lib/mocks", async (actual) => ({
  ...(await actual<typeof import("../../lib/mocks")>()),
  hasMock: (level: number) => level < 3,
}));

const result = (of: Partial<TestResult>): TestResult => ({
  id: "one",
  mode: "mock",
  level: 2,
  status: "final",
  createdAt: "2026-12-01T10:00:00Z",
  totalItems: 60,
  correctItems: 40,
  missed: [],
  skills: null,
  asked: null,
  length: "full",
  delivery: "computer",
  formId: "hsk2-full-1",
  sections: [],
  parts: [],
  total: 200,
  passed: true,
  band: null,
  ...of,
});

const shown = (
  last: TestResult | null | undefined,
  { level = 2, waiting = "" } = {},
) =>
  render(
    <LastMock
      level={level}
      last={last}
      waiting={waiting ? { id: "w", level, formId: waiting } : undefined}
    />,
  ).container;

const filled = (box: HTMLElement) =>
  box.querySelector<HTMLElement>('[style*="width"]')?.style.width;

test("a failed mock says what is missing, marked on the bar", () => {
  const box = shown(result({ total: 150, passed: false }));
  expect(box).toHaveTextContent("Last HSK 2 mock150 / 300 Estimated");
  expect(box).toHaveTextContent("Pass ≥ 180");
  expect(screen.getByText("30 pts to pass")).toHaveStyle({
    "--tone-text": verdictTone(false).text,
  });
  expect(filled(box)).toBe("50%");
  expect(box.querySelector('[style="left: 60%;"]')).not.toBeNull();
  expect(box.textContent.match(/Estimated/g)).toHaveLength(1);
});

test("a passed one says so, in green", () => {
  const box = shown(result({ total: 210 }));
  expect(screen.getByText("Passed")).toHaveStyle({
    "--tone-text": verdictTone(true).text,
  });
  expect(box.querySelector<HTMLElement>("[aria-hidden]")).toHaveStyle({
    "--tone-bar": colors.guide,
  });
  expect(box).not.toHaveTextContent("opens");
});

// docs/account.md §3.4: graded by the level the mock was taken at.
test("an HSK 1 mock is out of 200, whatever level comes next", () => {
  const box = shown(result({ level: 1, total: 108, passed: false }));
  expect(box).toHaveTextContent("Last HSK 1 mock108 / 200");
  expect(box).toHaveTextContent("12 pts to pass");
  expect(box).toHaveTextContent("Pass ≥ 120");
});

test("the server's word on passing is the one shown", () => {
  shown(result({ total: 200, passed: false }));
  expect(screen.getByText("Not passed")).toBeInTheDocument();
});

// docs/test-me.md §2.2: only a full mock unlocks.
test("a mini mock is named so, and a passed one opens nothing", () => {
  const box = shown(result({ length: "mini" }));
  expect(box).toHaveTextContent("Last HSK 2 mini mock");
  expect(box).toHaveTextContent("Only a full mock opens the next level.");
});

test("a failed mini mock does not speak of opening", () => {
  const box = shown(result({ length: "mini", total: 100, passed: false }));
  expect(box).not.toHaveTextContent("opens");
});

test("unmarked Writing leaves no total, and no number", () => {
  const box = shown(result({ status: "marking", total: null, passed: null }));
  expect(box).toHaveTextContent(
    "Last HSK 2 mockNo total yet: Writing is not marked.",
  );
  expect(box).not.toHaveTextContent(/\/|Estimated|pass/);
});

// One still to be sent is newer than every result read.
test.each([
  ["hsk2-full-1", "Last HSK 2 mock"],
  ["hsk2-mini-1", "Last HSK 2 mini mock"],
])("a mock waiting to be sent, %s, shows no score", (waiting, title) => {
  const box = shown(result({}), { waiting });
  expect(box.textContent).toBe(`${title}Not sent yet, so there is no score.`);
});

test("before the results are read it says so, online or off", () => {
  const box = shown(undefined);
  expect(box.textContent).toBe("Your last mock has not loaded yet.");
  connection(false);
  expect(box.textContent).toBe(
    "You are offline. Your last mock has not loaded.",
  );
});

test("with none taken there is the pass line, and nothing filled", () => {
  const box = shown(null);
  expect(box).toHaveTextContent("No HSK 2 mock taken yetPass ≥ 180");
  expect(filled(box)).toBeUndefined();
});

test("with none taken and no paper there is nothing to say", () => {
  expect(shown(null, { level: 3 }).textContent).toBe("");
});

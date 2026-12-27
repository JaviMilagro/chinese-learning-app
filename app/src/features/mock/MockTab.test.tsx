// The HSK Mock tab of the hub (docs/test-me.md §1, §4).

import { fireEvent, render, screen } from "@testing-library/react";
import { BrowserRouter } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import type { TestResult } from "../../data/results";
import { button } from "../../lib/test-media";
import { MockTab } from "./MockTab";

interface Held {
  papers: string[];
  kept: unknown;
  last: unknown;
}
const held = vi.hoisted((): Held => ({ papers: [], kept: null, last: null }));
vi.mock("../../data/functions", () => ({
  useExamSession: () => [held.kept, vi.fn()],
  useLatestResult: (mode: string, level: number) => {
    const last = held.last as TestResult | null;
    return mode === "mock" && last?.level === level ? last : null;
  },
}));
vi.mock("../../lib/mocks", () => {
  const paperIds = (level: number, length?: string) =>
    held.papers.filter((id) =>
      id.startsWith(`hsk${String(level)}-${length ? `${length}-` : ""}`),
    );
  return { paperIds, hasMock: (level: number) => paperIds(level).length > 0 };
});

beforeEach(() => {
  held.papers = ["hsk2-full-1", "hsk2-mini-1", "hsk3-full-1"];
  held.kept = null;
  held.last = null;
  history.replaceState(null, "", "/test?tab=mock");
});

function open(level = 2) {
  render(
    <BrowserRouter>
      <MockTab level={level} />
    </BrowserRouter>,
  );
}
const title = () => screen.getByRole("heading").textContent;
const at = () => location.pathname + location.search;

test("a level with no paper says it is coming, with nothing to tap", () => {
  open(1);
  expect(screen.getByText("Coming later")).not.toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});

test("a full mock is offered, and started", () => {
  open();
  expect(title()).toBe("HSK 2 · full mock");
  expect(document.body.textContent).toContain(
    "questions · ~55 min · Listening, Reading, Writing",
  );
  expect(screen.getByText("Pass mark")).not.toBeNull();
  expect(screen.getByText("180 / 300")).not.toBeNull();
  fireEvent.click(button("Start HSK 2 full mock"), { detail: 2 });
  expect(at()).toBe("/test?tab=mock");
  fireEvent.click(button("Start HSK 2 full mock"), { detail: 1 });
  expect(at()).toBe("/test/mock/full");
});

test("the mini mock is picked in place, and started", () => {
  open();
  const entries = history.length;
  fireEvent.click(screen.getByRole("button", { name: /^Mini/ }));
  expect(title()).toBe("HSK 2 · mini mock");
  expect(at()).toBe("/test?tab=mock&length=mini");
  expect(history.length).toBe(entries);
  fireEvent.click(button("Start HSK 2 mini mock"));
  expect(at()).toBe("/test/mock/mini");
});

test("a length with no paper is not offered, whatever the address asks", () => {
  history.replaceState(null, "", "/test?tab=mock&length=mini");
  open(3);
  expect(title()).toBe("HSK 3 · full mock");
  expect(screen.queryByRole("group")).toBeNull();
});

test("a mock under way is gone back to, and no other is offered", () => {
  held.kept = { formId: "hsk2-mini-1" };
  open(3);
  expect(screen.getByText("HSK 2 mini mock")).not.toBeNull();
  expect(screen.queryByRole("button", { name: /^Start/ })).toBeNull();
  fireEvent.click(button("Continue your mock"));
  expect(at()).toBe("/test/mock/mini");
});

test.each([null, {}, { formId: 3 }, { formId: "a-b" }])(
  "what is no mock under way is passed over: %j",
  (kept) => {
    held.kept = kept;
    open();
    expect(title()).toBe("HSK 2 · full mock");
  },
);

test.each([
  [214, "full", "Last HSK 2 full mock", "214 / 300 · Estimated", "214"],
  [null, "mini", "Last HSK 2 mini mock", "Writing is not marked yet", "…"],
])(
  "the last mock of the level leads to its result: %s",
  (total, length, name, text, tile) => {
    held.last = { id: "id-1", level: 2, total, length };
    open();
    const card = screen.getByRole("link");
    expect(card.getAttribute("href")).toBe("/test/mock/results/id-1");
    expect(card.textContent).toBe(`${tile}${name} ${text}`);
  },
);

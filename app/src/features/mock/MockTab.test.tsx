// The HSK Mock tab of the hub (docs/test-me.md §1, §4).

import { act, fireEvent, render, screen } from "@testing-library/react";
import { BrowserRouter, useSearchParams } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import type { TestResult } from "../../data/results";
import { button } from "../../lib/test-media";
import { resultTone } from "../../lib/theme";
import { byId } from "../../lib/levels";
import { MockTab } from "./MockTab";
import { paperOf } from "./paper";
import { begin } from "./session";
import { testForm } from "./testPaper";

interface Held {
  papers: string[];
  kept: unknown;
  last: unknown;
  waiting: unknown;
  // What useMockResult answers for the mock kept.
  handedIn: unknown;
  look: () => Promise<string>;
}
const held = vi.hoisted((): Held => ({
  papers: [],
  kept: null,
  last: null,
  waiting: undefined,
  handedIn: null,
  look: () => new Promise<string>(() => {}),
}));
// `stuck`: a copy that cannot be removed. It is no spy, which would see to the
// rejection itself and hide one the tab left unhandled.
const { save, stuck } = vi.hoisted(() => ({
  save: vi.fn(() => Promise.resolve()),
  stuck: { on: false, save: () => Promise.reject(new Error("no room")) },
}));
vi.mock("../../data/functions", () => {
  const atLevel = (value: unknown, level: number) =>
    (value as { level: number } | null | undefined)?.level === level;
  return {
    useExamSession: () => [held.kept, stuck.on ? stuck.save : save],
    markMock: () => new Promise(() => {}),
    lookAtMarking: () => held.look(),
    useMockResult: () => held.handedIn,
    useLatestResult: (mode: string, level: number) =>
      mode === "mock" && atLevel(held.last, level)
        ? (held.last as TestResult)
        : null,
    useWaitingMock: (level: number) =>
      atLevel(held.waiting, level) ? held.waiting : undefined,
  };
});
vi.mock("../../lib/mocks", async (original) => {
  const paperIds = (level: number, length?: string) =>
    held.papers.filter((id) =>
      id.startsWith(`hsk${String(level)}-${length ? `${length}-` : ""}`),
    );
  return {
    ...(await original<object>()),
    paperIds,
    hasMock: (level: number) => paperIds(level).length > 0,
  };
});
// The paper of each name the app has: its level and length are in the name.
const paper = (formId: string) =>
  paperOf({
    ...testForm,
    formId,
    level: formId.startsWith("hsk2") ? 2 : 3,
    length: formId.includes("-mini-") ? "mini" : "full",
  });
vi.mock("./papers", () => ({
  loadPaper: (formId: string) =>
    Promise.resolve(held.papers.includes(formId) ? paper(formId) : undefined),
}));

beforeEach(() => {
  held.papers = ["hsk2-full-1", "hsk2-mini-1", "hsk3-full-1"];
  held.kept = null;
  held.last = null;
  held.waiting = undefined;
  held.handedIn = null;
  held.look = () => new Promise(() => {});
  save.mockClear();
  stuck.on = false;
  history.replaceState(null, "", "/test?tab=mock");
});

// As the hub passes it.
function Tab({ level }: { level: number }) {
  const [, setParams] = useSearchParams();
  return (
    <MockTab
      level={level}
      change={(name, pick) => {
        const next = new URLSearchParams(window.location.search);
        next.set(name, pick(next.get(name)) ?? "");
        setParams(next, { replace: true });
      }}
    />
  );
}
async function open(level = 2) {
  render(
    <BrowserRouter>
      <Tab level={level} />
    </BrowserRouter>,
  );
  // The kept mock's paper is read.
  await act(async () => {});
}
const title = () => screen.getByRole("heading").textContent;
const at = () => location.pathname + location.search;
const pressed = (name: string) => button(name).getAttribute("aria-pressed");
const GONE = "The mock you had begun is no longer in the app.";
const kept = (formId: string) => begin(paper(formId), "id", "paper");

test("a level with no paper says it is coming, with nothing to tap", async () => {
  await open(1);
  expect(screen.getByText("Coming later")).not.toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});

test("a full mock is offered, and started", async () => {
  await open();
  expect(title()).toBe("HSK 2 · Full mock");
  expect(
    screen.getByText("60 questions · ~55 min · Listening, Reading, Writing"),
  ).not.toBeNull();
  expect([pressed("Full"), pressed("Mini")]).toEqual(["true", "false"]);
  expect(screen.getByText("Pass mark")).not.toBeNull();
  expect(screen.getByText("180 / 300")).not.toBeNull();
  fireEvent.click(button("Start HSK 2 full mock"), { detail: 2 });
  expect(at()).toBe("/test?tab=mock");
  fireEvent.click(button("Start HSK 2 full mock"), { detail: 1 });
  expect(at()).toBe("/test/mock/full");
});

test("the mini mock is picked in place, with its own numbers", async () => {
  await open();
  const entries = history.length;
  fireEvent.click(button("Mini"));
  expect(title()).toBe("HSK 2 · Mini mock");
  // Its own items and minutes, and no pause.
  expect(
    screen.getByText("17 questions · ~15 min · Listening, Reading, Writing"),
  ).not.toBeNull();
  expect([pressed("Full"), pressed("Mini")]).toEqual(["false", "true"]);
  expect(at()).toBe("/test?tab=mock&length=mini");
  expect(history.length).toBe(entries);
  fireEvent.click(button("Start HSK 2 mini mock"));
  expect(at()).toBe("/test/mock/mini");
});

test("a length with no paper is not offered, whatever the address asks", async () => {
  history.replaceState(null, "", "/test?tab=mock&length=mini");
  await open(3);
  expect(title()).toBe("HSK 3 · Full mock");
  expect(screen.queryByRole("group")).toBeNull();
});

test.each([
  ["at another level", 3],
  ["at a level with no paper", 1],
])("a mock under way is gone back to, %s", async (_, level) => {
  held.kept = kept("hsk2-mini-1");
  await open(level);
  expect(screen.getByText("HSK 2 mini mock")).not.toBeNull();
  expect(screen.queryByRole("button", { name: /^Start/ })).toBeNull();
  expect(screen.queryByText("Coming later")).toBeNull();
  expect(save).not.toHaveBeenCalled();
  // Not the second tap of a double tap.
  fireEvent.click(button("Continue your mock"), { detail: 2 });
  expect(at()).toBe("/test?tab=mock");
  fireEvent.click(button("Continue your mock"), { detail: 1 });
  expect(at()).toBe("/test/mock/mini");
});

test.each([
  [
    "whose paper is gone",
    () => ({ ...kept("hsk2-mini-1"), formId: "hsk2-mini-9" }),
  ],
  [
    "whose paper was changed under its name",
    () => ({
      ...kept("hsk2-mini-1"),
      stage: { at: "listening", step: 99, heard: 0, closes: null },
    }),
  ],
])("a kept mock %s is dropped, and said once", async (_, copy) => {
  held.kept = copy();
  await open();
  expect(screen.getByRole("status").textContent).toBe(GONE);
  expect(save).toHaveBeenCalledWith(null);
  expect(button("Start HSK 2 full mock")).not.toBeNull();
});

test("an old copy that cannot be removed is looked past", async () => {
  held.kept = kept("hsk2-mini-1");
  held.handedIn = "waiting";
  stuck.on = true;
  await open();
  expect(button("Start HSK 2 full mock")).not.toBeNull();
});

test.each(["waiting", { id: "id" }])(
  "a copy of a mock already handed in is dropped without a word: %j",
  async (result) => {
    held.kept = kept("hsk2-mini-1");
    held.handedIn = result;
    await open();
    expect(save).toHaveBeenCalledWith(null);
    expect(screen.queryByText(GONE)).toBeNull();
    expect(button("Start HSK 2 full mock")).not.toBeNull();
  },
);

test.each([null, {}, { formId: 3 }])(
  "what is no kept mock is passed over: %j",
  async (copy) => {
    held.kept = copy;
    await open();
    expect(title()).toBe("HSK 2 · Full mock");
    expect(screen.queryByText(GONE)).toBeNull();
    expect(save).not.toHaveBeenCalled();
  },
);

const card = () => screen.getByRole("link");
const tone = () =>
  (card().firstElementChild as HTMLElement).style.getPropertyValue(
    "--tone-text",
  );
const toneOf = (total: number) => resultTone(byId(2).exam, total).text;

test.each([
  [214, "full", "Last HSK 2 full mock 214 / 300 · Estimated", toneOf(214)],
  [111, "mini", "Last HSK 2 mini mock 111 / 300 · Estimated", toneOf(111)],
  [null, "mini", "Last HSK 2 mini mock Writing is not marked yet", ""],
])(
  "the last mock of the level leads to its result: %s",
  async (total, length, text, colour) => {
    held.last = { id: "id-1", level: 2, total, length };
    await open();
    expect(card().getAttribute("href")).toBe("/test/mock/results/id-1");
    expect(card().textContent).toBe(text);
    expect(tone()).toBe(colour);
  },
);

test("a pass and a fail are not coloured alike", () => {
  expect(toneOf(214)).not.toBe(toneOf(111));
});

test("the last mock is of the level picked", async () => {
  held.last = { id: "id-3", level: 3, total: 200, length: "full" };
  await open(3);
  expect(card().textContent).toContain("Last HSK 3 full mock");
});

test("one still to be sent is the last, over an older result", async () => {
  held.last = { id: "id-1", level: 2, total: 150, length: "full" };
  held.waiting = { id: "id-2", level: 2, formId: "hsk2-mini-1" };
  await open();
  expect(card().getAttribute("href")).toBe("/test/mock/results/id-2");
  expect(card().textContent).toBe("Last HSK 2 mini mock Waiting to be sent");
});

test("a marking under way is said here as on the result page", async () => {
  held.last = { id: "id-1", level: 2, total: null, length: "mini" };
  held.look = () => Promise.resolve("marking");
  await open();
  expect(card().textContent).toBe(
    "Last HSK 2 mini mock Writing is being marked…",
  );
});

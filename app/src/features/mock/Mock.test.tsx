// The mock at /test/mock/:length: which paper it opens, and that what happens
// around it leaves it alone (docs/test-me.md §6).

import { act, fireEvent, render, screen } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { BrowserRouter, useRoutes } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import { standInForDialog } from "../../ui/test-dialog";
import { SETTLE_MS } from "../../ui/press";
import { button, fakeMedia } from "../../lib/test-media";
import { mockRoutes } from "./routes";
import type { Session } from "./session";

// What the data layer holds, which a test changes under the screen.
const held = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const state = {
    level: 3,
    kept: null as unknown,
    sat: [] as string[],
    // What useMockResult answers for the mock kept.
    result: null as unknown,
    // The device's copy cannot be written.
    stuck: false,
  };
  return {
    state,
    listeners,
    set(change: Partial<typeof state>) {
      Object.assign(state, change);
      for (const listener of listeners) listener();
    },
  };
});

vi.mock("../../data/functions", () => {
  const use = <T,>(read: () => T) =>
    useSyncExternalStore((listener) => {
      held.listeners.add(listener);
      return () => held.listeners.delete(listener);
    }, read);
  const save = (kept: unknown) => {
    if (held.state.stuck && kept === null)
      return Promise.reject(new Error("no"));
    held.set({ kept });
    return Promise.resolve();
  };
  return {
    useProfile: () => ({ hskLevel: use(() => held.state.level) }),
    useExamSession: () => [use(() => held.state.kept), save],
    // As data/exam.test.tsx has it: what is there is stamped with the tab.
    takeExam: (tab: string) => {
      const { kept } = held.state;
      if (kept !== null) held.set({ kept: { ...kept, tab } });
      return Promise.resolve(kept !== null);
    },
    useSatForms: () => use(() => held.state.sat),
    // Handing in has its own tests (HandIn.test.tsx).
    submitMock: () => new Promise(() => {}),
    useMockResult: () => use(() => held.state.result),
  };
});

const loaded = vi.hoisted(() => vi.fn());
vi.mock("../../lib/mocks", () => ({
  paperIds: (level: number, length: string) =>
    level === 3 && length === "full" ? ["hsk3-full-1", "hsk3-full-2"] : [],
}));
vi.mock("./papers", async () => {
  const { paperOf } = await import("./paper");
  const { testForm } = await import("./testPaper");
  return {
    loadPaper: loaded.mockImplementation(() =>
      Promise.resolve(paperOf(testForm)),
    ),
  };
});

let media: ReturnType<typeof fakeMedia>;
beforeEach(() => {
  held.listeners.clear();
  held.set({ level: 3, kept: null, sat: [], result: null, stuck: false });
  media = fakeMedia();
  standInForDialog();
});

function Screens() {
  return useRoutes([...mockRoutes, { path: "*", element: <h1>Elsewhere</h1> }]);
}

async function open(length = "full") {
  history.replaceState(null, "", `/test/mock/${length}`);
  render(
    <BrowserRouter>
      <Screens />
    </BrowserRouter>,
  );
  // The paper is read, then what it needs is looked for.
  await act(async () => {});
  await act(async () => {});
}
const running = (stage: Session["stage"], more = {}) => ({
  resultId: "id",
  formId: "hsk3-full-1",
  delivery: "paper",
  answers: {},
  stage,
  ...more,
});
const second = running(
  { at: "listening", step: 1, heard: 0, closes: null },
  { answers: { "hsk3-full-1/L1/1": "A" } },
);
const over = running({ at: "break", next: "reading", until: null });
const heading = () => screen.getByRole("heading", { level: 1 }).textContent;

test.each(["mini", "half"])(
  "with no paper for it, /test/mock/%s leads to the hub",
  async (length) => {
    await open(length);
    await screen.findByRole("heading", { name: "Elsewhere" });
    expect(location.pathname + location.search).toBe("/test?tab=mock");
  },
);

const heard = running({ at: "listening", step: 0, heard: 0, closes: null });
test.each([
  ["a reloaded", heard, null],
  ["a just started", null, "Begin without saving"],
])("a change of level leaves %s mock where it is", async (_, kept, start) => {
  vi.useFakeTimers();
  held.set({ kept });
  await open();
  if (start) fireEvent.click(button(start));
  // What happens after opening is what a second reading of the device's first
  // copy would lose.
  await act(() => vi.advanceTimersByTimeAsync(0));
  media.end();
  await act(async () => {
    held.set({ level: 1 });
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(location.pathname).toBe("/test/mock/full");
  expect(held.state.kept).toMatchObject({
    stage: { step: 0, heard: 1 },
  });
});

test("Start begins the mock, and the second tap of a double does not", async () => {
  await open();
  fireEvent.click(button("Begin without saving"), { detail: 2 });
  expect(held.state.kept).toBeNull();
  fireEvent.click(button("Begin without saving"));
  expect(heading()).toContain("第 1 题");
  expect(held.state.kept).toMatchObject({ formId: "hsk3-full-1" });
});

test("Start takes up the mock another tab began meanwhile", async () => {
  await open();
  act(() => {
    held.set({ kept: { ...second, tab: "another" } });
  });
  await act(async () => {
    fireEvent.click(button("Begin without saving"));
    await Promise.resolve();
  });
  expect(heading()).toContain("第 2 题");
});

test("leaving asks first, takes no stray press, and empties the device", async () => {
  vi.useFakeTimers();
  held.set({ kept: over });
  await open();
  fireEvent.click(button("Leave the mock"));
  fireEvent.click(button("Leave"));
  expect(held.state.kept).not.toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(SETTLE_MS));
  await act(async () => {
    fireEvent.click(button("Leave"));
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(held.state.kept).toBeNull();
  expect(screen.queryByText("Open in another tab")).toBeNull();
  expect(location.pathname + location.search).toBe("/test?tab=mock");
});

test("a copy that will not go does not hold the learner who leaves", async () => {
  vi.useFakeTimers();
  held.set({ kept: over, stuck: true });
  await open();
  fireEvent.click(button("Leave the mock"));
  await act(() => vi.advanceTimersByTimeAsync(SETTLE_MS));
  await act(async () => {
    fireEvent.click(button("Leave"));
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(location.pathname + location.search).toBe("/test?tab=mock");
});

test("the paper sat less often is the next one", async () => {
  held.set({ sat: ["hsk3-full-1"] });
  await open();
  expect(heading()).toBe("Full mock");
  expect(loaded).toHaveBeenLastCalledWith("hsk3-full-2");
});

test("the paper chosen stays, though what was sat changes meanwhile", async () => {
  await open();
  loaded.mockClear();
  act(() => {
    held.set({ sat: ["hsk3-full-1"] });
  });
  await act(async () => {});
  expect(loaded).not.toHaveBeenCalledWith("hsk3-full-2");
});

test.each(["waiting", { id: "id" }])(
  "a copy of a mock already handed in is dropped, and another offered: %j",
  async (result) => {
    held.set({ kept: over, result });
    await open();
    expect(heading()).toBe("Full mock");
    expect(held.state.kept).toBeNull();
    expect(screen.queryByRole("button", { name: "Leave the mock" })).toBeNull();
  },
);

test("the question whether to leave goes when the clock ends the mock", async () => {
  held.set({
    kept: running({
      at: "work",
      section: "writing",
      // The sentence: the paper's written character has nothing to draw.
      page: 1,
      deadline: Date.now() + 300,
    }),
  });
  await open();
  fireEvent.click(button("Leave the mock"));
  expect(screen.getByText("Leave this mock?")).not.toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(screen.queryByText("Leave this mock?")).toBeNull();
});

test("an old copy that cannot be removed does not stop another beginning", async () => {
  held.set({ kept: over, result: "waiting", stuck: true });
  await open();
  await act(async () => {
    fireEvent.click(button("Begin without saving"));
    await Promise.resolve();
  });
  expect(heading()).toContain("第 1 题");
});

test("one that another tab takes while the paper loads is left to it", async () => {
  let arrive: (paper: unknown) => void = () => {};
  const paper = await (await import("./papers")).loadPaper("hsk3-full-1");
  loaded.mockImplementationOnce(() => new Promise((done) => (arrive = done)));
  held.set({ kept: second });
  await open();
  const theirs = {
    ...second,
    answers: { "hsk3-full-1/L1/1": "C" },
    tab: "another",
  };
  act(() => {
    held.set({ kept: theirs });
  });
  await act(async () => {
    arrive(paper);
    await Promise.resolve();
  });
  expect(heading()).toBe("Open in another tab");
  expect(held.state.kept).toEqual(theirs);
});

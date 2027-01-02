// The feedback on a talk (docs/talk-to-me.md §4.3, §8).

import { answerTone } from "../../lib/theme";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import * as account from "../../data/account";
import { ApiError } from "../../data/api";
import * as data from "../../data/functions";
import { button, tap } from "../../lib/test-media";
import { Feedback, type Finished } from "./Feedback";
import { opensAgain } from "./opens";
import { WAKING } from "../../data/open";
import { sleepingServer } from "../../data/test-sleeping";

const MADE: NonNullable<Finished["feedback"]> = {
  sessionId: "2b6f0cc9-0c4f-4b8e-9f0e-6a3f5d1b7c11",
  topic: null,
  level: 3,
  durationSeconds: 220,
  turnCount: 6,
  learnerTurnCount: 3,
  takeaway: "You talked about your weekend.",
  grammarUsed: [],
  fixes: [],
  practicePhrases: [],
  words: [{ word: "饭馆", pinyin: "fànguǎn", level: 2, meanings: ["inn"] }],
};

const again = vi.fn();
const leave = vi.fn();
afterEach(() => {
  vi.restoreAllMocks();
  again.mockClear();
  leave.mockClear();
  vi.useRealTimers();
});

async function open(ask: () => Promise<Finished>) {
  const router = createMemoryRouter(
    [
      {
        path: "*",
        element: (
          <Feedback
            about="小雅 · HSK 3"
            lost={false}
            ask={ask}
            onAgain={again}
            onLeave={leave}
          />
        ),
      },
    ],
    { initialEntries: ["/talk/live"] },
  );
  // With no StrictMode, as in production: its second run of the effects would
  // hide where the focus goes.
  const shown = render(<RouterProvider router={router} />);
  await act(() => Promise.resolve());
  return { router, ...shown };
}
// The second click of a double click.
const second = (name: string) => {
  fireEvent.click(button(name), { detail: 2 });
};
const answers = (finished: Finished) => () => Promise.resolve(finished);
const fails = (code: ApiError["code"]) => () =>
  Promise.reject(new ApiError(code));
const header = () => screen.getByRole("heading", { level: 1 }).parentElement;

test("while it waits it says so, offers no reload, and can be left", async () => {
  vi.useFakeTimers();
  const { container } = await open(() => new Promise(() => {}));
  expect(container.querySelector("canvas")).not.toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(document.activeElement?.textContent).toBe(
    "Getting your feedback. This can take a minute. If you leave now, you will not see it.",
  );
  expect(screen.queryByRole("button", { name: "Reload" })).toBeNull();
  expect(header()?.textContent).toContain("小雅 · HSK 3");
  await tap("Back to Talk To Me");
  expect(leave).toHaveBeenCalled();
});

test("the feedback is shown under the talk's line, with no score", async () => {
  await open(answers({ feedback: MADE }));
  expect(header()?.textContent).toContain("小雅 (Xiǎoyǎ) · HSK 3 · 3:40");
  expect(document.activeElement?.tagName).toBe("H1");
  expect(screen.getByText(MADE.takeaway)).toBeDefined();
  expect(
    screen.getByText("No fixes needed — smooth conversation!"),
  ).toBeDefined();
  expect(screen.queryByText("Estimated")).toBeNull();
  await tap("New talk");
  expect(again).toHaveBeenCalled();
});

test("what was said is not struck through, and said to have been said", async () => {
  const fix = {
    id: "fix1",
    wrongZh: "两个米饭",
    wrongPy: "liǎng ge mǐfàn",
    rightZh: "两碗米饭",
    rightPy: "liǎng wǎn mǐfàn",
    note: "",
    grammarId: null,
  };
  const { container } = await open(
    answers({ feedback: { ...MADE, fixes: [fix] } }),
  );
  expect(
    screen.getByRole("heading", { name: "Fixes to try · 1" }),
  ).toBeDefined();
  // docs/talk-to-me.md §4.3: a line through it would cross the tone marks.
  expect(container.querySelector("s, del, strike")).toBeNull();
  const said = screen.getByText("两个米饭").parentElement;
  expect(said?.textContent).toBe("You said 两个米饭 (liǎng ge mǐfàn)");
  expect(said?.style.getPropertyValue("--tone-text")).toBe(
    answerTone.wrong.text,
  );
});

test("a talk on a topic has its name on the line", async () => {
  const topic = { id: "t", title: "Ordering food", zh: "点菜", pinyin: "diǎn" };
  await open(answers({ feedback: { ...MADE, topic } }));
  expect(header()?.textContent).toContain("Ordering food · 点菜 (diǎn) · 3:40");
});

test("the picked words are saved as words from a talk", async () => {
  const save = vi.spyOn(data, "saveSuggestedWords").mockResolvedValue();
  await open(answers({ feedback: MADE }));
  await tap("Save 1 word to Vocabulary");
  expect(save).toHaveBeenCalledWith(MADE.words, "talk");
});

test("a talk too short for feedback says so", async () => {
  await open(answers({ reason: "too_short" }));
  expect(document.activeElement?.textContent).toBe(
    "Chat was too short for feedback.",
  );
  expect(button("New talk")).toBeDefined();
});

test("with the day's feedback used, it says when it opens again", async () => {
  await open(answers({ reason: "cap_reached" }));
  // opens.test.ts has the words, "tomorrow" among them, zone by zone.
  expect(document.activeElement?.textContent).toBe(
    `Today's feedback is used up. ${opensAgain()}`,
  );
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
});

test("offline is said, with a way to try again", async () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  await open(fails("provider_unavailable"));
  expect(document.activeElement?.textContent).toBe(
    "You are offline. Your talk is still here: try again when you are connected again.",
  );
  expect(button("Try again")).toBeDefined();
});

test("signed out, signing in again is offered", async () => {
  vi.spyOn(account, "countUnsaved").mockResolvedValue(1);
  const { router } = await open(fails("not_signed_in"));
  expect(document.activeElement?.textContent).toBe(
    "Please sign in again. Your feedback was not made.",
  );
  await tap("Sign in again");
  await act(() => Promise.resolve());
  expect(router.state.location.pathname).toBe("/profile");
});

test("a second tap starts no new talk", async () => {
  await open(answers({ reason: "too_short" }));
  second("New talk");
  expect(again).not.toHaveBeenCalled();
});

test("Try again stands alone, with the header's way out", async () => {
  await open(fails("provider_unavailable"));
  expect(
    screen.getAllByRole("button", { name: "Back to Talk To Me" }),
  ).toHaveLength(1);
});

test("a second tap does not sign in again", async () => {
  const count = vi.spyOn(account, "countUnsaved").mockResolvedValue(1);
  await open(fails("not_signed_in"));
  second("Sign in again");
  expect(count).not.toHaveBeenCalled();
});

test.each([
  ["with feedback", { feedback: MADE }],
  ["without", { reason: "too_short" as const }],
])("%s, New talk is docked", async (_, answer) => {
  await open(answers(answer));
  expect(button("New talk").closest("[data-long]")).toBeTruthy();
});

// docs/contracts/app.md, A server that sleeps.
test("the wait for the feedback says that the server wakes", async () => {
  sleepingServer();
  await open(() => new Promise(() => {}));
  expect(
    await screen.findByText(new RegExp(WAKING), undefined, { timeout: 5000 }),
  ).toBeDefined();
});

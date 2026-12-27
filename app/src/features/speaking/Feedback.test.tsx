// The feedback on a finished practice (docs/test-me-speaking.md §2).

import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { BrowserRouter } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, ApiError } from "../../data/api";
import * as data from "../../data/functions";
import { button, tap } from "../../lib/test-media";
import * as words from "../../lib/words";
import { Feedback } from "./Feedback";
import type { Attempt } from "./Session";

const ATTEMPT: Attempt = {
  level: 3,
  setId: "hsk3-1",
  answers: [{ itemId: "hsk3-1/S1/1", text: "好", uncertain: ["好"] }],
  capped: false,
};
type Made = Awaited<ReturnType<typeof api.speakingFeedback>>;
const word = (text: string, level = 3) => ({
  word: text,
  pinyin: "p",
  level,
  meanings: ["m"],
});
const MADE: Made = {
  level: 3,
  takeaway: "You kept going.",
  grammarUsed: [{ grammarId: "G3-001", pattern: "把……", note: "Used well." }],
  fixes: [
    {
      id: "fix1",
      wrongZh: "一个茶",
      wrongPy: "yí gè chá",
      rightZh: "一杯茶",
      rightPy: "yì bēi chá",
      note: "Tea comes in cups.",
      grammarId: "G3-013",
    },
  ],
  practicePhrases: [
    {
      id: "pr1",
      word: "凉快",
      pinyin: "liángkuai",
      reasonTag: "asr_uncertain",
      note: "Say it again.",
    },
  ],
  words: [word("茶"), word("一"), word("二"), word("辣", 4)],
  partChecks: [
    { part: 1, state: "done", note: "Both repeated." },
    { part: 2, state: "partly", note: "" },
    { part: 3, state: "not_yet", note: "You said nothing in this part." },
  ],
};

let ask = vi.spyOn(api, "speakingFeedback");
const again = vi.fn();
beforeEach(() => {
  ask = vi.spyOn(api, "speakingFeedback").mockResolvedValue(MADE);
  window.history.replaceState({ idx: 0 }, "", "/test/speaking");
});
afterEach(() => {
  vi.restoreAllMocks();
});

const open = async (attempt = ATTEMPT) => {
  const shown = render(
    <StrictMode>
      <BrowserRouter>
        <Feedback attempt={attempt} onAgain={again} />
      </BrowserRouter>
    </StrictMode>,
  );
  await act(() => Promise.resolve());
  return shown;
};
const says = (text: string | RegExp) => screen.queryByText(text) !== null;

test("while it waits it says so, and leaving gives the request up", async () => {
  ask.mockReturnValue(new Promise(() => {}));
  const shown = await open();
  expect(says(/This can take a minute. If you leave now, it is lost./)).toBe(
    true,
  );
  const signal = ask.mock.lastCall?.[1];
  expect(signal?.aborted).toBe(false);
  expect(button("Back to Test Me")).toBeDefined();
  shown.unmount();
  expect(signal?.aborted).toBe(true);
});

test("the feedback is shown, marked as estimated, part by part", async () => {
  await open();
  expect(ask.mock.lastCall?.[0]).toEqual({
    level: 3,
    setId: "hsk3-1",
    answers: ATTEMPT.answers,
  });
  for (const text of [
    "Estimated",
    "1 of 3 parts done",
    "You kept going.",
    "Fixes to try",
    "一杯茶",
    "Tea comes in cups.",
    "You said nothing in this part.",
    "Speech recognition unsure",
    "Speech recognition doesn't grade tones.",
    "Used well.",
  ])
    expect(says(text), text).toBe(true);
  expect(says(/— Partly/)).toBe(true);
  expect(says(/ended early/)).toBe(false);
  await tap("Practise again");
  expect(again).toHaveBeenCalled();
});

test("the picked words go to Vocabulary, as their cards where there are", async () => {
  const save = vi.spyOn(data, "saveWords").mockResolvedValue();
  vi.spyOn(words, "wordsOfLevel").mockResolvedValue([
    { id: "茶", word: "茶", pinyin: "p" } as words.Card,
    { id: "一|p", word: "一", pinyin: "p" } as words.Card,
  ]);
  await open();
  // The first three are picked.
  fireEvent.click(screen.getByRole("checkbox", { name: "Save 二" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Save 辣" }));
  await tap("Save 3 words to Vocabulary");
  await act(() => Promise.resolve());
  expect(save).toHaveBeenCalledWith(
    [
      { itemKey: "茶", level: 3 },
      { itemKey: "一|p", level: 3 },
      {
        itemKey: "辣",
        level: 4,
        snapshot: { word: "辣", pinyin: "p", meanings: ["m"] },
      },
    ],
    "test",
  );
  expect(button("Saved to Vocabulary")).toBeDefined();
});

test("words that cannot be saved are said, and can be saved again", async () => {
  vi.spyOn(data, "saveWords").mockRejectedValue(new Error("full"));
  vi.spyOn(words, "wordsOfLevel").mockResolvedValue([]);
  await open();
  await tap("Save 3 words to Vocabulary");
  await act(() => Promise.resolve());
  expect(says("The words could not be saved.")).toBe(true);
  expect(button("Save 3 words to Vocabulary")).toBeDefined();
});

test.each([
  [
    "failed",
    true,
    "provider_unavailable",
    "The feedback could not be made. Your answers are still here.",
  ],
  [
    "offline",
    false,
    "provider_unavailable",
    "You are offline. Your answers are still here: try again when you are connected again.",
  ],
  [
    "signed out",
    true,
    "not_signed_in",
    "Please sign in again. Your feedback was not made.",
  ],
] as const)(
  "a request that %s is said so, and tried again with the same answers",
  async (_, online, code, text) => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
    ask.mockRejectedValue(new ApiError(code));
    await open();
    expect(document.activeElement?.textContent).toBe(text);
    ask.mockResolvedValue(MADE);
    await tap("Try again");
    await act(() => Promise.resolve());
    expect(ask.mock.lastCall?.[0].answers).toEqual(ATTEMPT.answers);
    expect(says("You kept going.")).toBe(true);
  },
);

test("the day's feedbacks used up are said with the time, and no retry", async () => {
  const resetsAt = "2026-03-02T00:00:00Z";
  ask.mockRejectedValue(new ApiError("cap_reached", resetsAt));
  await open();
  const time = new Date(resetsAt).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
  expect(
    says(
      `Today's limit for speaking feedback is used up. It opens again at ${time}.`,
    ),
  ).toBe(true);
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
});

test("a practice the day's limit ended says so, and names no day", async () => {
  await open({ ...ATTEMPT, capped: true });
  expect(
    says(
      "Today's limit for recordings is used up, so the practice ended early.",
    ),
  ).toBe(true);
  expect(document.body.textContent).not.toContain("tomorrow");
});

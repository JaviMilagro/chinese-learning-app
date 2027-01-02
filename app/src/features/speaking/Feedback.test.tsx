// The feedback on a finished practice (docs/test-me-speaking.md §2).

import { act, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { BrowserRouter } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import * as account from "../../data/account";
import { api, ApiError } from "../../data/api";
import * as data from "../../data/functions";
import { button, tap } from "../../lib/test-media";
import { ConversationFeedback } from "../../ui/ConversationFeedback";
import { Pattern } from "../../ui/Pattern";
import { secondTap } from "./fake-microphone";
import { Feedback } from "./Feedback";
import type { Attempt } from "./Session";
import { Unsaved } from "../../lib/unsaved";
import { WAKING } from "../../data/open";
import { sleepingServer } from "../../data/test-sleeping";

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
    "Practice feedback",
    "1 of 3 parts done",
    "You kept going.",
    "Fixes to try · 1",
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

test("the picked words go to Vocabulary as test words", async () => {
  const save = vi.spyOn(data, "saveSuggestedWords").mockResolvedValue();
  await open();
  await tap("Save 3 words to Vocabulary");
  await vi.waitFor(() => {
    expect(button("Saved to Vocabulary")).toBeDefined();
  });
  expect(save).toHaveBeenCalledWith(MADE.words.slice(0, 3), "test");
});

test("while words are saved, a second tap saves nothing and none is ticked", async () => {
  const save = vi
    .spyOn(data, "saveSuggestedWords")
    .mockReturnValue(new Promise(() => {}));
  await open();
  await tap("Save 3 words to Vocabulary");
  await tap("Save 3 words to Vocabulary");
  expect(save).toHaveBeenCalledTimes(1);
  expect(
    screen.getByRole<HTMLInputElement>("checkbox", { name: "Save 辣" })
      .disabled,
  ).toBe(true);
});

test("words that cannot be saved are said, and can be saved again", async () => {
  vi.spyOn(data, "saveSuggestedWords").mockRejectedValue(new Error("full"));
  await open();
  await tap("Save 3 words to Vocabulary");
  await act(() => Promise.resolve());
  expect(says("The words could not be saved.")).toBe(true);
  expect(button("Save 3 words to Vocabulary")).toBeDefined();
});

// The app says that one over the screen (App.tsx).
test("words that could not be saved anywhere are not said twice", async () => {
  vi.spyOn(data, "saveSuggestedWords").mockRejectedValue(new Unsaved());
  await open();
  await tap("Save 3 words to Vocabulary");
  await act(() => Promise.resolve());
  expect(says("The words could not be saved.")).toBe(false);
  expect(button("Save 3 words to Vocabulary")).toBeDefined();
});

test("a feedback with nothing in it draws no empty block", async () => {
  ask.mockResolvedValue({
    ...MADE,
    takeaway: "",
    grammarUsed: [],
    fixes: [],
    practicePhrases: [],
    words: [],
  });
  await open();
  for (const text of [/Fixes to try/, "Save new words", "Grammar used"])
    expect(says(text), String(text)).toBe(false);
  expect(says(/Practise saying these/)).toBe(false);
});

test("brackets are marked as pinyin only after Chinese, and the count stays up", async () => {
  ask.mockResolvedValue({
    ...MADE,
    takeaway: "You said 喝茶 (hē chá) well (like a native).",
  });
  const { container } = await open();
  const marked = [...container.querySelectorAll('[lang="zh-Latn"]')].map(
    (one) => one.textContent,
  );
  expect(marked).toContain("(hē chá)");
  expect(marked.join()).not.toContain("native");
  expect(
    screen.getByRole("button", { name: /Practise saying these/ }).textContent,
  ).toBe("Practise saying these 1Speech recognition doesn't grade tones.");
});

test("brackets that hold Chinese are Chinese, in a pattern and in a sentence", () => {
  const { container } = render(
    <>
      <Pattern text="没（有）……（以外）" />
      <Pattern text="Say it (以外)." prose />
    </>,
  );
  const said = (lang: string) =>
    [...container.querySelectorAll(`[lang="${lang}"]`)].map(
      (one) => one.textContent,
    );
  expect(said("zh-CN")).toEqual(["没", "（有）", "……", "（以外）", "(以外)"]);
  expect(said("zh-Latn")).toEqual([]);
});

test("with no badge and nothing to show, not even a card is drawn", () => {
  const nothing = {
    ...MADE,
    takeaway: "",
    grammarUsed: [],
    fixes: [],
    practicePhrases: [],
    words: [],
  };
  const { container } = render(
    <ConversationFeedback feedback={nothing} onSave={vi.fn()} />,
  );
  expect(container.querySelector("section")).toBeNull();
});

test("the wait offers no reload, however long, and arrival is told", async () => {
  vi.useFakeTimers();
  let reply: (made: Made) => void = vi.fn();
  ask.mockReturnValue(
    new Promise((resolve) => {
      reply = resolve;
    }),
  );
  await open();
  expect(document.activeElement?.textContent).toContain(
    "Getting your feedback",
  );
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(screen.queryByRole("button", { name: "Reload" })).toBeNull();
  await act(async () => {
    reply(MADE);
    await Promise.resolve();
  });
  expect(document.activeElement?.tagName).toBe("H1");
  vi.useRealTimers();
});

test("a second tap of a double tap does not try again", async () => {
  ask.mockRejectedValue(new ApiError("provider_unavailable"));
  await open();
  const asked = ask.mock.calls.length;
  await secondTap("Try again");
  expect(ask).toHaveBeenCalledTimes(asked);
  ask.mockReturnValue(new Promise(() => {}));
  await tap("Try again");
  expect(document.activeElement?.textContent).toContain(
    "Getting your feedback",
  );
});

test.each([
  [0, 1, "/test/speaking"],
  [2, 0, "/profile"],
])(
  "signed out with %i changes unsent, signing in again is offered",
  async (unsaved, signedOut, path) => {
    vi.spyOn(account, "countUnsaved").mockResolvedValue(unsaved);
    const out = vi.spyOn(account, "signOut").mockResolvedValue();
    ask.mockRejectedValue(new ApiError("not_signed_in"));
    await open();
    expect(document.activeElement?.textContent).toBe(
      "Please sign in again. Your feedback was not made.",
    );
    await tap("Sign in again");
    await act(() => Promise.resolve());
    expect(out).toHaveBeenCalledTimes(signedOut);
    expect(location.pathname).toBe(path);
  },
);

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
      `Today's limit for speaking feedback is used up, so these answers will not be reviewed. Feedback opens again at ${time}.`,
    ),
  ).toBe(true);
  expect(
    screen.getAllByRole("button", { name: "Back to Test Me" }),
  ).toHaveLength(2);
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
});

test("a practice the day's limit ended says so, and names no day", async () => {
  await open({ ...ATTEMPT, capped: true });
  expect(
    says(
      "Today's limit for HSK Speaking is used up, so the practice ended early.",
    ),
  ).toBe(true);
  expect(document.body.textContent).not.toContain("tomorrow");
});

test("the way on is docked, and the way back stays at the end of the page", async () => {
  await open();
  const docked = (name: string) =>
    screen.getAllByRole("button", { name }).at(-1)?.closest("[data-long]");
  expect(docked("Practise again")).toBeTruthy();
  expect(docked("Back to Test Me")).toBeFalsy();
});

const EARLY = "HSK Speaking is not available now, so the practice ended early.";
const NO_FEEDBACK =
  "The feedback could not be made. It is not available now. These answers will not be reviewed.";
const back = () => screen.getByText("Back to Test Me", { selector: "button" });

test("closed to the practice and to its feedback is said once", async () => {
  ask.mockRejectedValue(new ApiError("not_available"));
  await open({ ...ATTEMPT, capped: "closed" });
  expect(says(`${EARLY} These answers will not be reviewed.`)).toBe(true);
  expect(document.body.textContent.match(/not available now/g)).toHaveLength(1);
  expect(back().className).toContain("primary");
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
});

test.each([
  ["no limit", undefined, null],
  [
    "the day's limit",
    true,
    "Today's limit for HSK Speaking is used up, so the practice ended early.",
  ],
])(
  "feedback that is not to be had now, after %s",
  async (_, capped, before) => {
    ask.mockRejectedValue(new ApiError("not_available"));
    await open({ ...ATTEMPT, ...(capped && { capped }) });
    expect(says(NO_FEEDBACK)).toBe(true);
    if (before) expect(says(before)).toBe(true);
    expect(back().className).toContain("primary");
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  },
);

test("a practice closed early still says so when the feedback only fails", async () => {
  ask.mockRejectedValue(new ApiError("provider_unavailable"));
  await open({ ...ATTEMPT, capped: "closed" });
  expect(says(EARLY)).toBe(true);
  expect(button("Try again")).toBeDefined();
});

// docs/contracts/app.md, A server that sleeps.
test("the wait for the feedback says that the server wakes", async () => {
  sleepingServer();
  ask.mockReturnValue(new Promise(() => {}));
  await open();
  expect(
    await screen.findByText(new RegExp(WAKING), undefined, { timeout: 5000 }),
  ).toBeDefined();
});

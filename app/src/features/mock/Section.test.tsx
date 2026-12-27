// The break and a section of Reading (docs/test-me.md §6), on a small paper.

import { act, fireEvent, screen } from "@testing-library/react";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import type { MockForm, MockStimulus } from "../../lib/content-types";
import { button } from "../../lib/test-media";
import { SETTLE_MS } from "../../ui/press";
import { standInForDialog } from "../../ui/test-dialog";
import { paperOf } from "./paper";
import { begin, type Session } from "./session";
import { item, testForm } from "./testPaper";
import { showMock } from "./testScreen";

// Handing in has its own tests (HandIn.test.tsx): here it never ends.
vi.mock("../../data/functions", async (original) => ({
  ...(await original<object>()),
  submitMock: () => new Promise(() => {}),
}));

const replies: MockStimulus = {
  ...(testForm.stimuli[2] as MockStimulus),
  stimulusId: "replies",
  bank: [
    {
      letter: "A",
      isSpare: false,
      tokensWithPinyin: [{ hanzi: "好的", pinyin: "hǎo de" }],
    },
  ],
};
const bankStimulus: MockStimulus = {
  ...(testForm.stimuli[2] as MockStimulus),
  stimulusId: "words",
  bank: [
    {
      letter: "A",
      word: "已经",
      isSpare: false,
      tokensWithPinyin: [{ hanzi: "已经", pinyin: "yǐjīng" }],
    },
    { letter: "B", image: "a.webp", alt: "A cat.", isSpare: false },
    {
      letter: "C",
      isSpare: true,
      tokensWithPinyin: [{ hanzi: "好的", pinyin: "hǎo de" }],
    },
  ],
};
const passage: MockStimulus = {
  ...(testForm.stimuli[2] as MockStimulus),
  stimulusId: "text",
  kind: "reading_passage",
  passage: {
    hanzi: "他很好。",
    tokensWithPinyin: [{ hanzi: "他很好。", pinyin: "tā hěn hǎo" }],
  },
};
const gap = {
  hanzi: "我____来。",
  tokensWithPinyin: null,
  gapPinyin: null,
  givenWord: null,
  image: null,
  minChars: null,
};
const star = (number: number) =>
  item("R3", number, "read_star_mcq", {
    stimulusId: "text",
    prompt: { ...gap, hanzi: `★他${String(number)}怎么样？` },
    options: [{ key: "A", word: "好", pinyin: "hǎo", meaning: null }],
  });
const form: MockForm = {
  ...testForm,
  stimuli: [bankStimulus, passage],
  items: [
    item("R2", 1, "read_word_bank", {
      stimulusId: "words",
      prompt: gap,
      showPinyin: "all",
    }),
    item("R2", 2, "read_word_bank", { stimulusId: "words", prompt: gap }),
    star(3),
    star(4),
  ],
};
const paper = paperOf(form);
const [FIRST, SECOND, , LAST] = form.items.map((one) => one.itemId) as [
  string,
  string,
  string,
  string,
];
const MIN = 60_000;

beforeEach(() => {
  vi.useFakeTimers();
  standInForDialog();
});

const wait = async (ms: number) => {
  await act(() => vi.advanceTimersByTimeAsync(ms));
};
function open(stage: Session["stage"], on = paper) {
  return showMock(on, { ...begin(on, "id", "paper"), stage });
}
const reading = (): Session["stage"] => ({
  at: "work",
  section: "reading",
  page: 0,
  deadline: Date.now() + 30 * MIN,
});
const title = () => screen.getByRole("heading", { level: 1 }).textContent;
const click = (name: string | RegExp) => {
  fireEvent.click(button(name));
};

test("the pause counts down and goes on by itself, or is skipped", async () => {
  const held = open({
    at: "break",
    next: "reading",
    until: Date.now() + 5 * MIN,
  });
  expect(title()).toBe("Reading is next");
  const minutes = paper.sections.find(({ id }) => id === "reading")?.minutes;
  expect(
    screen.getByText(
      `Reading has ${String(minutes)} minutes. Its clock starts when the pause ends or you skip the wait.`,
    ),
  ).not.toBeNull();
  expect(screen.getByRole("timer").textContent).toBe("Pause · 5:00");
  await wait(5 * MIN);
  expect(held.current?.stage.at).toBe("work");
});

test("a section that waits for a tap says its minutes and when its clock starts", () => {
  open({ at: "break", next: "reading", until: null });
  const minutes = paper.sections.find(({ id }) => id === "reading")?.minutes;
  expect(
    screen.getByText(
      `Reading has ${String(minutes)} minutes. The clock starts when you tap.`,
    ),
  ).not.toBeNull();
});

test.each([
  ["Start Reading", null],
  ["Skip wait", 5 * MIN],
])("%s starts the section", (name, pause) => {
  const until = pause && Date.now() + pause;
  const held = open({ at: "break", next: "reading", until });
  fireEvent.click(button(name), { detail: 2 });
  expect(held.current?.stage.at).toBe("break");
  click(name);
  expect(held.current?.stage).toMatchObject({ at: "work", page: 0 });
});

const entry = (letter: string) =>
  button(new RegExp(`^(Picture )?${letter}($|[ ,#.])`));
const pressed = (letter: string) => entry(letter).getAttribute("aria-pressed");

// docs/test-me.md §6: at HSK 1 and 2 only.
test.each([
  [2, "dìtíxuǎncítiánkòng"],
  [3, ""],
] as const)("the line over a question read at HSK %i", (level, spelt) => {
  open(reading(), paperOf({ ...form, level }));
  const line = screen.getByRole("heading", { level: 1 });
  expect(
    [...line.querySelectorAll("rt")].map((one) => one.textContent).join(""),
  ).toBe(spelt);
});

test("one question to a page: its sentence, and its bank to tap", () => {
  const held = open(reading());
  expect(title()).toBe("第 1 题 · 选词填空");
  expect(screen.getByText("第 1 / 4 题")).not.toBeNull();
  // A word with its pinyin and a picture, where the paper shows pinyin.
  expect(entry("A").textContent).toContain("yǐjīng");
  expect(entry("B").querySelector("img")).not.toBeNull();
  // A picture is named by what it shows.
  expect(entry("B").getAttribute("aria-label")).toBe("Picture B. A cat.");
  fireEvent.click(entry("B"));
  fireEvent.click(entry("A"));
  expect(held.current?.answers).toEqual({ [FIRST]: "A" });
  // The word stands in the gap with its pinyin over it.
  const sentence = screen.getByText("yǐjīng", {
    selector: "p rt",
  });
  expect(sentence).not.toBeNull();
  // Nothing turns the page by itself.
  expect(title()).toBe("第 1 题 · 选词填空");
  fireEvent.click(entry("A"));
  expect(held.current?.answers).toEqual({});
});

test("a letter of another bank is that bank's own", () => {
  const other = { ...bankStimulus, stimulusId: "more" };
  const items = [
    ...form.items.slice(0, 2),
    item("R2", 5, "read_word_bank", { stimulusId: "more", prompt: gap }),
  ];
  const held = open(
    reading(),
    paperOf({ ...form, stimuli: [bankStimulus, other], items }),
  );
  fireEvent.click(entry("A"));
  click("Question 5, part 2");
  expect(entry("A").textContent).not.toContain("used in");
  fireEvent.click(entry("A"));
  expect(Object.values(held.current?.answers ?? {})).toEqual(["A", "A"]);
});

test("the strip and the page follow to a new page", () => {
  // jsdom lays nothing out: the current number is said to stand far along.
  const scrolled = vi.fn();
  const top = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  Object.defineProperties(HTMLElement.prototype, {
    offsetLeft: {
      configurable: true,
      get(this: HTMLElement) {
        return this.getAttribute("aria-current") ? 500 : 0;
      },
    },
    offsetWidth: { configurable: true, get: () => 40 },
    scrollLeft: { configurable: true, get: () => 0, set: scrolled },
  });
  onTestFinished(() => {
    for (const name of ["offsetLeft", "offsetWidth", "scrollLeft"])
      Reflect.deleteProperty(HTMLElement.prototype, name);
    top.mockRestore();
  });
  open(reading());
  scrolled.mockClear();
  top.mockClear();
  click("Question 4, part 3");
  expect(scrolled).toHaveBeenLastCalledWith(520);
  expect(top).toHaveBeenCalledWith(0, 0);
  expect(button("Question 4, part 3").getAttribute("aria-current")).toBe(
    "page",
  );
  expect(button("Question 1, part 2").hasAttribute("aria-current")).toBe(false);
});

test("the pause after a section the clock ended says so", () => {
  open({ at: "break", next: "reading", until: null, timeUp: true });
  expect(screen.getByRole("alert").textContent).toContain("Time’s up");
});

test("a letter another question has says whose, and moves here", () => {
  const held = open(reading());
  fireEvent.click(entry("A"));
  click("Next");
  expect(entry("A").textContent).toContain("used in question 1");
  // No pinyin where this question shows none.
  expect(entry("A").textContent).not.toContain("yǐjīng");
  fireEvent.click(entry("A"));
  expect(held.current?.answers).toEqual({ [SECOND]: "A" });
  // Said once, for who cannot see the strip.
  expect(screen.getByText("Moved from question 1")).not.toBeNull();
  click("Previous");
  expect(screen.queryByText(/Moved from/)).toBeNull();
  // A picture says whose it is in its name.
  click("Next");
  fireEvent.click(entry("B"));
  click("Previous");
  expect(entry("B").getAttribute("aria-label")).toBe(
    "Picture B, used in question 2. A cat.",
  );
});

test("the second tap of a double tap does not take an answer back", () => {
  open(reading());
  fireEvent.click(entry("A"), { detail: 1 });
  fireEvent.click(entry("A"), { detail: 2 });
  expect(pressed("A")).toBe("true");
});

test("replies are listed one under another, in a button each", () => {
  const items = [
    item("R2", 1, "read_reply_match", {
      stimulusId: "replies",
      showPinyin: "all",
    }),
  ];
  open(reading(), paperOf({ ...form, stimuli: [replies], items }));
  expect(entry("A").textContent).toContain("hǎo de");
  expect(entry("A").querySelector("p")).toBeNull();
});

test("a text of two questions stands once, with both under it", () => {
  const held = open(reading());
  click("Question 3, part 3");
  expect(title()).toBe("第 3–4 题 · 阅读，回答问题");
  expect(screen.getAllByText("他很好。")).toHaveLength(1);
  expect(screen.getByText("★他4怎么样？")).not.toBeNull();
  expect(screen.queryByText("tā hěn hǎo")).toBeNull();
  for (const one of screen.getAllByRole("button", { name: /好/ }))
    fireEvent.click(one);
  expect(Object.keys(held.current?.answers ?? {})).toHaveLength(2);
});

test("the pages are walked in any order, and their answers kept", () => {
  const held = open(reading());
  expect(button("Previous").hasAttribute("disabled")).toBe(true);
  click("Question 4, part 3");
  // A new page takes the focus to its heading.
  button("Previous").focus();
  click("Previous");
  expect(title()).toBe("第 2 题 · 选词填空");
  expect(document.activeElement).toBe(
    screen.getByRole("heading", { level: 1 }),
  );
  fireEvent.click(entry("A"));
  click("Previous");
  // The strip shows each letter picked, and a dash where there is none.
  const strip = screen.getByRole("navigation", { name: "Question numbers" });
  expect(strip.textContent).toBe("1—2A3—4—");
  click("Question 2, part 2, answered");
  expect(pressed("A")).toBe("true");
  expect(held.current?.answers).toEqual({ [SECOND]: "A" });
  expect(screen.queryByText(/Correct|Wrong/)).toBeNull();
});

test("the second tap of a double tap does not turn a second page", () => {
  open(reading());
  fireEvent.click(button("Next"), { detail: 1 });
  fireEvent.click(button("Next"), { detail: 2 });
  expect(title()).toBe("第 2 题 · 选词填空");
  fireEvent.click(button("Previous"), { detail: 2 });
  expect(title()).toBe("第 2 题 · 选词填空");
});

const toEnd = () => {
  click("Question 4, part 3");
  click("Hand in Reading");
};

test("handing in asks, says how many are blank, and can be called off", async () => {
  const held = open(reading());
  toEnd();
  expect(screen.getByText(/4 without an answer/)).not.toBeNull();
  await wait(SETTLE_MS);
  click("Cancel");
  expect(screen.queryByText(/without an answer/)).toBeNull();
  click("Hand in Reading");
  click("Hand in");
  expect(held.current?.stage).toEqual({ at: "done" });
  expect(screen.queryByText(/Time’s up/)).toBeNull();
});

test("handed in with nothing blank, it only says there is no way back", () => {
  const held = open(reading());
  fireEvent.click(entry("A"));
  click("Next");
  fireEvent.click(entry("B"));
  click("Next");
  for (const one of screen.getAllByRole("button", { name: /好/ }))
    fireEvent.click(one);
  click("Hand in Reading");
  expect(screen.getByText("You cannot come back to it.")).not.toBeNull();
  expect(held.current?.answers[LAST]).toBe("A");
});

test("the clock warns at 5:00 and at 1:00", async () => {
  open(reading());
  await wait(25 * MIN);
  expect(screen.getByText("Under 5:00 left")).not.toBeNull();
  await wait(4 * MIN);
  expect(screen.getByText("Under 1:00 left")).not.toBeNull();
});

test("when the time is up the section is closed, and the next screen says so", async () => {
  const held = open(reading());
  await wait(30 * MIN);
  expect(held.current?.stage).toEqual({ at: "done", timeUp: true });
  expect(screen.getByRole("alert").textContent).toBe(
    "Time’s up. Your answers were handed in.",
  );
});

test("a clock set back leaves the section no more than its time", async () => {
  open(reading());
  vi.setSystemTime(Date.now() - 60 * MIN);
  await wait(1000);
  expect(screen.getByRole("timer").textContent).toBe("30:00");
});

test("Leave asks first from the break and from the section", async () => {
  open(reading());
  click("Leave the mock");
  expect(screen.getByText("Leave this mock?")).not.toBeNull();
  await wait(SETTLE_MS);
});

test("a text shows its pinyin where the paper says", () => {
  const items = [{ ...star(1), showPinyin: "all" as const }];
  open(reading(), paperOf({ ...form, items }));
  expect(screen.getByText("tā hěn hǎo")).not.toBeNull();
});

test("a clock set back leaves the pause no longer than it is", async () => {
  open({ at: "break", next: "reading", until: Date.now() + 5 * MIN });
  vi.setSystemTime(Date.now() - 60 * MIN);
  await wait(1000);
  expect(screen.getByRole("timer").textContent).toBe("Pause · 5:00");
});

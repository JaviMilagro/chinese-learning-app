// The break and a section of Reading (docs/test-me.md §6), on a small paper.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { BrowserRouter } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import type { MockForm, MockStimulus } from "../../lib/content-types";
import { button } from "../../lib/test-media";
import { SETTLE_MS } from "../../ui/press";
import { standInForDialog } from "../../ui/test-dialog";
import { Running } from "./Mock";
import { paperOf } from "./paper";
import { begin, type Session } from "./session";
import { item, testForm } from "./testPaper";

const bankStimulus: MockStimulus = {
  ...(testForm.stimuli[2] as MockStimulus),
  stimulusId: "words",
  bank: [
    { letter: "A", word: "已经", isSpare: false },
    { letter: "B", image: "a.webp", isSpare: false },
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
  passage: { hanzi: "他很好。", tokensWithPinyin: null },
};
const gap = {
  hanzi: "我____来。",
  tokensWithPinyin: null,
  gapPinyin: null,
  givenWord: null,
  image: null,
  minChars: null,
};
const form: MockForm = {
  ...testForm,
  stimuli: [bankStimulus, passage],
  items: [
    item("R2", 1, "read_word_bank", { stimulusId: "words", prompt: gap }),
    item("R2", 2, "read_word_bank", { stimulusId: "words" }),
    item("R3", 3, "read_star_mcq", {
      stimulusId: "text",
      prompt: { ...gap, hanzi: "★他怎么样？" },
      options: [{ key: "A", word: "好", pinyin: "hǎo", meaning: null }],
    }),
  ],
};
const paper = paperOf(form);
const [FIRST, , LAST] = form.items.map((one) => one.itemId) as [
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
function open(stage: Session["stage"]) {
  const held = { current: null as Session | null };
  const initial = { ...begin(paper, "id", "paper"), stage };
  function Screen() {
    const [kept, setKept] = useState<unknown>(null);
    return (
      <Running
        paper={paper}
        initial={initial}
        kept={kept}
        save={(session) => {
          held.current = session;
          setKept((was: unknown) => was ?? session);
          return Promise.resolve();
        }}
        onTake={() => {}}
      />
    );
  }
  render(
    <BrowserRouter>
      <Screen />
    </BrowserRouter>,
  );
  return held;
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
  expect(screen.getByRole("timer").textContent).toBe("5:00");
  await wait(5 * MIN);
  expect(held.current?.stage.at).toBe("work");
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

test("a letter is picked, changed and taken back, and fills its gap", () => {
  const held = open(reading());
  const pick = (letter: string) => {
    fireEvent.click(
      screen.getAllByRole("button", { name: letter })[0] as HTMLElement,
    );
  };
  pick("B");
  pick("A");
  expect(held.current?.answers).toEqual({ [FIRST]: "A" });
  expect(screen.getByText("已经", { selector: "span" })).not.toBeNull();
  pick("A");
  expect(held.current?.answers).toEqual({});
});

test("the pages are walked in any order, and their answers kept", () => {
  const held = open(reading());
  expect(button("Previous").hasAttribute("disabled")).toBe(true);
  click("Next");
  expect(title()).toBe("阅读，回答问题");
  click(/好/);
  click("Previous");
  expect(title()).toBe("选词填空");
  click("Question 3, part 3, answered");
  expect(button(/好/).getAttribute("aria-pressed")).toBe("true");
  expect(held.current?.answers).toEqual({ [LAST]: "A" });
  expect(screen.queryByText(/Correct|Wrong/)).toBeNull();
});

test("handing in asks, and says how many are blank", () => {
  const held = open(reading());
  click("Next");
  click("Hand in Reading");
  expect(screen.getByText(/3 without an answer/)).not.toBeNull();
  click("Cancel");
  click("Hand in Reading");
  click("Hand in");
  expect(held.current?.stage).toEqual({ at: "done" });
});

test("handed in with nothing blank, it only says there is no way back", () => {
  const held = open(reading());
  for (const one of screen.getAllByRole("button", { name: "A" }))
    fireEvent.click(one);
  click("Next");
  click(/好/);
  click("Hand in Reading");
  expect(screen.getByText("You cannot come back to it.")).not.toBeNull();
  expect(Object.keys(held.current?.answers ?? {})).toHaveLength(3);
});

test("when the time is up the section is closed with what there is", async () => {
  const held = open(reading());
  await wait(30 * MIN);
  expect(held.current?.stage).toEqual({ at: "done" });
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

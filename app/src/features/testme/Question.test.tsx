// One question and its explanation: docs/test-me.md §5.2 and §5.6.

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { fakeMedia, tap } from "../../lib/test-media";
import { fingerTap } from "../../lib/test-touch";
import type { MockStimulus, TestItem } from "../../lib/content-types";
import { Question } from "./Question";
import { quizOfLevel } from "./quizFile";
import type { Answer } from "./quizRound";

afterEach(cleanup);

const onNext = vi.fn();

function Asked({
  item,
  stimulus,
}: {
  item: TestItem;
  stimulus: MockStimulus | undefined;
}) {
  const [answer, setAnswer] = useState<Answer>();
  return (
    <Question
      item={item}
      stimulus={stimulus}
      answer={answer}
      onAnswer={setAnswer}
      next="Next question"
      onNext={onNext}
    />
  );
}

// An HSK 1 question, as its file has it.
async function ask(id: string) {
  const file = await quizOfLevel(1);
  const item = file?.items.find((i) => i.itemId === id);
  if (!item) throw new Error(`no question ${id}`);
  render(
    <Asked
      item={item}
      stimulus={file?.stimuli.find((s) => s.stimulusId === item.stimulusId)}
    />,
  );
}

const GAP = "hsk1-qq-measure-book";
const HEARD = "hsk1-qq-reply-time";
const MEANING = "hsk1-qq-word-meaning-ping2guo3-82f9679c";
const TEXT = "hsk1-qq-text-sister";

const main = () => document.body.textContent;
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const option = (name: RegExp) => button(name);
const verdict = (text: string) =>
  screen.getByText(text, { selector: "section span" });

test("the screen's heading says what to do, and is read out", async () => {
  await ask(GAP);
  const heading = screen.getByRole("heading", { level: 1 });
  expect(heading).toHaveTextContent("Pick the word that fits");
  expect(heading).toHaveFocus();
});

test("meanings and reasons stay hidden until the answer", async () => {
  await ask(GAP);
  expect(main()).not.toContain("measure word for books");
  expect(main()).not.toContain("counts family members");
  fireEvent.click(option(/口/));
  // The picked one's reason, the line about the question, every meaning.
  expect(main()).toContain("口 (kǒu) counts family members, not books.");
  expect(main()).toContain("Books are counted with 本 (běn).");
  expect(main()).toContain("measure word for books");
  expect(main()).not.toContain("counts pieces and money, not books");
  expect(verdict("Not quite")).toBeInTheDocument();
});

test("the explanation is green when right, and red when not", async () => {
  const edge = (title: string) =>
    verdict(title).closest("section")?.style.getPropertyValue("--tone-border");
  await ask(GAP);
  fireEvent.click(option(/本/));
  expect(edge("Correct")).toBe("#157A62");
  cleanup();
  await ask(GAP);
  fireEvent.click(option(/口/));
  expect(edge("Not quite")).toBe("#C43E3E");
  cleanup();
  await ask(GAP);
  fireEvent.click(button(/not sure/));
  expect(edge("The answer")).toBe("#C43E3E");
});

test("the right word fills the gap, and answers cannot be changed", async () => {
  await ask(GAP);
  const sentence = () => document.querySelector("p[lang='zh-CN']");
  expect(sentence()).not.toHaveTextContent("本");
  fireEvent.click(option(/本/));
  expect(sentence()).toHaveTextContent("本");
  expect(verdict("Correct")).toBeVisible();
  fireEvent.click(option(/块/));
  expect(main()).not.toContain("块 (kuài) counts pieces");
});

test("I’m not sure shows the answer and its explanation", async () => {
  await ask(GAP);
  fireEvent.click(button("I’m not sure — show explanation"));
  expect(verdict("The answer")).toBeInTheDocument();
  expect(main()).toContain("Books are counted with 本 (běn).");
  expect(option(/本/)).toHaveTextContent("Correct");
});

// WebKit: the time of a playing clip moves at every read.
test("a recording plays while its time moves at every read", async () => {
  const media = fakeMedia();
  media.moving = true;
  await ask(HEARD);
  await tap("Listen: the recording");
  media.reach(1);
  button("Playing…: the recording");
});

test("a listening question has both speeds, and its words come after", async () => {
  await ask(HEARD);
  button("Listen: the recording");
  button("0.75× Slow: the recording");
  expect(main()).not.toContain("现在几点");
  fireEvent.click(button("I didn’t catch it — show explanation"));
  expect(main()).toContain("现在几点");
  expect(main()).toContain("xiànzài jǐ diǎn");
});

test("a short text is shown with its question", async () => {
  await ask(TEXT);
  const [passage, question] = document.querySelectorAll("p[lang='zh-CN']");
  expect(passage).toHaveTextContent("哥哥");
  expect(question).toHaveTextContent("哪儿");
  // Pinyin above the words, as the level shows it.
  expect(passage?.querySelector("rt")).toHaveTextContent("wǒ");
});

test("a word’s meaning is asked with no word in the options", async () => {
  await ask(MEANING);
  expect(option(/apple/)).toHaveAccessibleName("C apple");
  expect(main()).toContain("苹果");
});

test("the second tap of a double tap neither answers nor moves on", async () => {
  await ask(GAP);
  onNext.mockClear();
  fireEvent.click(button(/not sure/), { detail: 2 });
  expect(screen.queryByText("The answer")).toBeNull();
  fireEvent.click(option(/本/));
  fireEvent.click(button("Next question"), { detail: 2 });
  expect(onNext).not.toHaveBeenCalled();
  fireEvent.click(button("Next question"), { detail: 1 });
  expect(onNext).toHaveBeenCalledOnce();
});

// HSK 1 has no sentence without pinyin.
const bare = {
  type: "read_gap_choice",
  showPinyin: "none",
  prompt: {
    hanzi: "周末____看电影。",
    tokensWithPinyin: [
      { hanzi: "周末", pinyin: "zhōumò" },
      { hanzi: "____", pinyin: null },
    ],
  },
  options: [
    { key: "A", word: "或者", pinyin: "huòzhě", meaning: "or" },
    { key: "B", word: "还是", pinyin: "háishi", meaning: "or", why: "No." },
  ],
  answer: { correctKey: "A" },
  review: {
    transcriptPinyin: "zhōumò huòzhě kàn diànyǐng",
    oneLineExplanation: null,
  },
} as unknown as TestItem;

test("a sentence without pinyin has none until it is answered", () => {
  render(<Asked item={bare} stimulus={undefined} />);
  for (const reading of ["zhōumò", "huòzhě"])
    expect(main()).not.toContain(reading);
  expect(screen.queryByText("or")).toBeNull();
  // The gap is named for a screen reader.
  expect(screen.getByText("gap")).toBeInTheDocument();
  fireEvent.click(option(/或者/));
  expect(screen.getByText("zhōumò huòzhě kàn diànyǐng")).toBeInTheDocument();
  expect(document.querySelector("rt")).toHaveTextContent("zhōumò");
  expect(option(/或者/)).toHaveTextContent("huòzhě");
});

test("the wrong pick is marked, and a skipped question has none", async () => {
  await ask(GAP);
  expect(screen.getByText("口")).toHaveAttribute("lang", "zh-CN");
  fireEvent.click(option(/口/));
  expect(option(/口/)).toHaveTextContent("Wrong");
  expect(main()).toContain("Not right. The answer is");
  cleanup();
  await ask(GAP);
  fireEvent.click(button(/not sure/));
  expect(main()).not.toContain("Wrong");
  expect(main()).not.toContain("Not right.");
});

test("an option without a word shows its reading, not its meaning", () => {
  const item = {
    ...bare,
    options: [{ key: "A", word: null, pinyin: "māma", meaning: "mother" }],
  } as unknown as TestItem;
  render(<Asked item={item} stimulus={undefined} />);
  expect(option(/māma/)).toHaveAccessibleName("A māma");
  expect(screen.getByText("māma")).not.toHaveAttribute("lang");
});

test("tiles have no pinyin until the order is checked", () => {
  const item = {
    ...bare,
    type: "order_words",
    prompt: { tiles: [{ hanzi: "我", pinyin: "wǒ" }] },
    options: [],
    answer: { correctOrder: ["我"] },
  } as unknown as TestItem;
  render(<Asked item={item} stimulus={undefined} />);
  expect(main()).not.toContain("wǒ");
  fireEvent.click(button("我"));
  fireEvent.click(button("Check word order"));
  expect(main()).toContain("wǒ");
});

// Where every tap of a finger counts as the first, the second is told by the
// time between them.
test("a finger's second tap does not move on", async () => {
  await ask(GAP);
  onNext.mockClear();
  fingerTap(button(/not sure/), 10_000);
  fingerTap(button("Next question"), 10_150);
  expect(onNext).not.toHaveBeenCalled();
  fingerTap(button("Next question"), 10_600);
  expect(onNext).toHaveBeenCalledOnce();
});

// docs/test-me.md §1, §2, §6 and §10.

import { expect, test } from "vitest";
import { mediaOf, nextForm, paperOf } from "./paper";
import { audio, item, testForm } from "./testPaper";

test("Listening plays each item's recording, after a shared one its question", () => {
  const { steps } = paperOf(testForm);
  expect(
    steps.map(({ item, clip, question, plays, gapSec }) => ({
      part: item.part,
      clip,
      question,
      plays,
      gapSec,
    })),
  ).toEqual([
    { part: "L1", clip: "mock/pic.mp4", plays: 2, gapSec: 6 },
    {
      part: "L2",
      clip: "mock/talk.mp4",
      question: "mock/question.mp4",
      plays: 2,
      gapSec: 7,
    },
  ]);
});

test("the later sections take their minutes from the level's exam", () => {
  const full = paperOf(testForm);
  expect(full.sections.map((one) => [one.id, one.minutes])).toEqual([
    ["reading", 30],
    ["writing", 20],
  ]);
  expect(full.transferMin).toBe(5);
  const mini = paperOf({ ...testForm, length: "mini" });
  expect(mini.sections.map((one) => one.minutes)).toEqual([8, 6]);
  expect(mini.transferMin).toBe(0);
});

test("a matching item has a page to itself, though it shares its bank", () => {
  const { sections } = paperOf(testForm);
  expect(
    sections.map((one) =>
      one.pages.map((page) => page.map((item) => item.part)),
    ),
  ).toEqual([
    [["R2"], ["R2"]],
    [["W1"], ["W2"]],
  ]);
});

test("the questions on one text share a page, and two texts do not", () => {
  const on = (number: number, stimulus: string) =>
    item("R3", number, "read_star_mcq", { stimulusId: stimulus });
  const items = [on(1, "one"), on(2, "one"), on(3, "two")];
  const [reading] = paperOf({ ...testForm, items }).sections;
  expect(reading?.pages.map((page) => page.length)).toEqual([2, 1]);
});

test("a section the level's exam has no time for is refused", () => {
  // HSK 1 has no Writing.
  expect(() => paperOf({ ...testForm, level: 1 })).toThrow(
    "No time for writing",
  );
});

test("a form without its question's recording is refused", () => {
  const silent = { ...audio("x.mp4"), path: null };
  const items = testForm.items.map((one) =>
    one.part === "L2" ? { ...one, audio: silent } : one,
  );
  expect(() => paperOf({ ...testForm, items })).toThrow("No recording");
});

test("a form without a recording is refused", () => {
  const silent = { ...audio("x.mp4"), path: null };
  const items = [item("L1", 1, "listen_pic_match", { audio: silent })];
  expect(() => paperOf({ ...testForm, items })).toThrow("No recording");
});

test("all recordings and pictures of a form, each once", () => {
  expect(mediaOf(testForm)).toEqual({
    audio: ["mock/talk.mp4", "mock/pic.mp4", "mock/question.mp4"],
    images: ["mock/a.webp"],
  });
});

test("what is used twice is fetched once, and every place is looked in", () => {
  const picture = item("L1", 1, "listen_pic_choice", {
    audio: audio("same.mp4"),
    prompt: { ...item("L1", 1, "listen_pic_choice").prompt, image: "p.webp" },
    options: [
      { key: "A", word: null, pinyin: null, meaning: null, image: "o.webp" },
    ],
  });
  const stimuli = testForm.stimuli.map((one) => ({
    ...one,
    audio: null,
    bank: null,
    mediaAssets: ["m.webp"],
  }));
  expect(mediaOf({ ...testForm, stimuli, items: [picture, picture] })).toEqual({
    audio: ["same.mp4"],
    images: ["m.webp", "p.webp", "o.webp"],
  });
});

test("the paper sat least is next, in the order of their numbers", () => {
  const ids = ["hsk1-full-10", "hsk1-full-2"];
  expect(nextForm(ids, [])).toBe("hsk1-full-2");
  expect(nextForm(ids, ["hsk1-full-2"])).toBe("hsk1-full-10");
  expect(nextForm(ids, ["hsk1-full-2", "hsk1-full-10"])).toBe("hsk1-full-2");
  const often = ["hsk1-full-2", "hsk1-full-2", "hsk1-full-10"];
  expect(nextForm(ids, often)).toBe("hsk1-full-10");
  expect(nextForm([], [])).toBeUndefined();
});

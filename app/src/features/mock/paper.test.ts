import { expect, test } from "vitest";
import { mediaOf, nextForm, paperOf } from "./paper";
import { audio, item, testForm } from "./testPaper";

test("Listening plays each item's recording, after a shared one its question", () => {
  const { steps } = paperOf(testForm);
  expect(
    steps.map(({ part, clip, question, plays, gapSec }) => ({
      part,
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

test("items of one bank share a page, others have one each", () => {
  const { sections } = paperOf(testForm);
  expect(
    sections.map((one) =>
      one.pages.map((page) => page.map((item) => item.part)),
    ),
  ).toEqual([[["R2", "R2"]], [["W1"], ["W2"]]]);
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

test("the paper sat least is next, in the order of their numbers", () => {
  const ids = ["hsk1-full-10", "hsk1-full-2"];
  expect(nextForm(ids, [])).toBe("hsk1-full-2");
  expect(nextForm(ids, ["hsk1-full-2"])).toBe("hsk1-full-10");
  expect(nextForm(ids, ["hsk1-full-2", "hsk1-full-10"])).toBe("hsk1-full-2");
  expect(nextForm([], [])).toBeUndefined();
});

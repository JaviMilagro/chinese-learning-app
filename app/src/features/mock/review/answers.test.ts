// The right answer of each kind of lettered question.

import { expect, test } from "vitest";
import { item } from "../testPaper";
import { rightAnswer } from "./answers";

const keyed = item("L1", 1, "listen_pic_choice");

test("a picture among the item's own options is the answer", () => {
  const options = [
    {
      key: "A" as const,
      word: null,
      pinyin: null,
      meaning: null,
      image: "mock/cat.webp",
      alt: "A cat.",
    },
  ];
  expect(rightAnswer({ ...keyed, options }, [])).toMatchObject({
    image: "mock/cat.webp",
    alt: "A cat.",
  });
});

test("a bank of bare words gives the word", () => {
  const bank = [{ letter: "A" as const, word: "女", isSpare: false }];
  expect(rightAnswer(keyed, bank)).toMatchObject({ word: "女", pinyin: "" });
});

test("a letter the paper does not have leaves what names the question", () => {
  expect(rightAnswer(keyed, [])).toEqual({ word: "", pinyin: "" });
});

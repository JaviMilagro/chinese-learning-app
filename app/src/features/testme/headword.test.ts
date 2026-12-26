// What a missed question is called: docs/test-me.md §5.4.

import { expect, test } from "vitest";
import type { TestItem } from "../../lib/content-types";
import { headwordOf } from "./headword";

const item = (
  destination: string,
  review: object,
  { level = 1, answer = {}, options = [] as object[] } = {},
) =>
  ({
    itemId: "made-up",
    level,
    answer,
    options,
    review: { destination, vocabWordId: null, targetChar: null, ...review },
  }) as unknown as TestItem;

test("a question is named by its card, character, order or right option", () => {
  expect(headwordOf(item("vocabulary", { vocabWordId: "站|zhàn@3" }))).toEqual({
    word: "站",
    pinyin: "zhàn",
  });
  expect(headwordOf(item("writing", { targetChar: "爱" }))).toEqual({
    word: "爱",
    pinyin: "",
  });
  expect(
    headwordOf(item("retest", {}, { answer: { correctOrder: ["我", "好"] } })),
  ).toEqual({ word: "我好", pinyin: "" });
  expect(
    headwordOf(
      item(
        "retest",
        {},
        {
          answer: { correctKey: "B" },
          options: [{ key: "B", word: "本", pinyin: "běn" }],
        },
      ),
    ),
  ).toEqual({ word: "本", pinyin: "běn" });
});

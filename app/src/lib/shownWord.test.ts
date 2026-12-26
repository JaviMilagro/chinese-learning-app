import { expect, test } from "vitest";
import { shownWord } from "./shownWord";
import type { Card } from "./words";

const card = {
  word: "学习",
  pinyin: "xuéxí",
  meanings: ["to study"],
} as unknown as Card;

test("a word with its card is shown from the card", () => {
  const item = { itemKey: "学|xué", snapshot: { word: "旧" } };
  expect(shownWord(item, card)).toEqual({
    item,
    card,
    word: "学习",
    pinyin: "xuéxí",
    meanings: ["to study"],
  });
});

test("one with no card from what was kept, then from its key", () => {
  const snapshot = { word: "学", pinyin: "xué", meanings: ["to learn", ""] };
  expect(shownWord({ itemKey: "x@y", snapshot }, undefined)).toMatchObject({
    word: "学",
    pinyin: "xué",
    meanings: ["to learn"],
  });
  for (const nothing of [null, { word: "", meanings: "no list" }])
    expect(
      shownWord({ itemKey: "学|xué", snapshot: nothing }, undefined),
    ).toMatchObject({ word: "学", pinyin: "xué", meanings: [] });
});

// What a missed question is called: docs/test-me.md §4.2.

import { expect, test } from "vitest";
import type { TestItem } from "./content-types";
import { bankSays, headwordOf, underHeadword } from "./headword";

const item = (
  destination: string,
  review: object,
  {
    level = 1,
    answer = {},
    options = [] as object[],
    tiles = [] as object[],
  } = {},
) =>
  ({
    itemId: "made-up",
    level,
    answer,
    options,
    prompt: { tiles },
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
  // A character drawn is read as its gap was.
  expect(
    headwordOf({
      ...item("writing", { targetChar: "安" }),
      prompt: { gapPinyin: "ān" },
    } as TestItem),
  ).toEqual({ word: "安", pinyin: "ān" });
  // The order's words, each with its pinyin, however the tiles are offered.
  expect(
    headwordOf(
      item(
        "retest",
        {},
        {
          answer: { correctOrder: ["我", "好"] },
          tiles: [
            { hanzi: "好", pinyin: "hǎo" },
            { hanzi: "我", pinyin: "wǒ" },
          ],
        },
      ),
    ),
  ).toEqual({ word: "我好", pinyin: "wǒ hǎo" });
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

test("an explanation does not say the word and its pinyin again", () => {
  expect(underHeadword("机场 (jīchǎng): airport.", "机场", "jīchǎng")).toBe(
    "airport.",
  );
  expect(underHeadword("An airport.", "机场", "jīchǎng")).toBe("An airport.");
  expect(underHeadword(null, "机场", "jīchǎng")).toBeNull();
});

test("what the content does not say is left empty", () => {
  expect(headwordOf(item("vocabulary", { vocabWordId: "站" }))).toEqual({
    word: "站",
    pinyin: "",
  });
  expect(headwordOf(item("vocabulary", { vocabWordId: "@2" }))).toEqual({
    word: "",
    pinyin: "",
  });
  expect(headwordOf(item("retest", {}))).toEqual({ word: "", pinyin: "" });
});

test("a bank's entry says its word, or else its sentence", () => {
  const entry = { letter: "A" as const, isSpare: false };
  expect(bankSays({ ...entry, word: "请" })).toMatchObject({
    word: "请",
    pinyin: "",
  });
  const tokensWithPinyin = [
    { hanzi: "不客气", pinyin: "bú kèqi" },
    { hanzi: "。", pinyin: null },
  ];
  expect(bankSays({ ...entry, tokensWithPinyin })).toMatchObject({
    word: "不客气。",
    pinyin: "bú kèqi",
  });
  const picture = { ...entry, image: "a.webp", alt: "A book." };
  expect(bankSays(picture)).toEqual({
    word: "",
    pinyin: "",
    image: "a.webp",
    alt: "A book.",
  });
});

// The sound-alike and look-alike words of the games, against the real word
// cards (docs/vocabulary.md 5.7).

import { beforeAll, describe, expect, test } from "vitest";
import groups from "../../../data/content/characters/groups.json";
import { gameWords } from "./games";
import { lookAlike, lookalikeChars, soundAlike } from "./gamesSounds";
import { wordsOfLevel, type Card } from "./words";

const chars = lookalikeChars(groups.lookalikes);
const word = (w: string, pinyin: string) => ({ word: w, pinyin });

test.each([
  ["a tone", word("买", "mǎi"), word("卖", "mài")],
  ["z and zh", word("早", "zǎo"), word("找", "zhǎo")],
  ["n and ng", word("饭", "fàn"), word("放", "fàng")],
  ["u and ü", word("路", "lù"), word("绿", "lǜ")],
  ["ü written u after q and x", word("去", "qù"), word("区", "qū")],
  ["one syllable of two", word("电视", "diànshì"), word("电脑", "diànnǎo")],
  // An n before a vowel begins the next syllable.
  ["ke neng, not ken eng", word("可能", "kěnéng"), word("可乐", "kělè")],
])("sound alike: %s", (_, a, b) => {
  expect(soundAlike(a, b)).toBe(true);
  expect(soundAlike(b, a)).toBe(true);
});

test.each([
  ["nothing near", word("书", "shū"), word("茶", "chá")],
  ["another number of syllables", word("书", "shū"), word("电视", "diànshì")],
  ["the same sound", word("他", "tā"), word("她", "tā")],
  ["the same word", word("好", "hǎo"), word("好", "hào")],
  ["both syllables", word("电视", "diànshì"), word("汽车", "qìchē")],
  // Two third tones are said as a second and a third.
  ["3 + 3 and 2 + 3", word("很好", "hěn hǎo"), word("痕好", "hén hǎo")],
])("do not sound alike: %s", (_, a, b) => {
  expect(soundAlike(a, b)).toBe(false);
});

test("look alike: one character of as many, or a listed pair", () => {
  const look = (a: string, b: string) =>
    lookAlike(word(a, ""), word(b, ""), chars);
  expect(look("电话", "电脑")).toBe(true);
  expect(look("大", "天")).toBe(true);
  expect(look("大", "书")).toBe(false);
  expect(look("书", "大")).toBe(false);
  expect(look("电话", "汽车")).toBe(false);
  expect(look("电话", "话")).toBe(false);
});

// The numbers the design was counted with: a word of HSK 1 to the level, and
// how many of them have at least one, two and three wrong choices. A word
// recorded inside a phrase is left out.
describe("the counts over the word cards", () => {
  let cards: readonly Card[];
  beforeAll(async () => {
    cards = (await Promise.all([1, 2, 3].map(wordsOfLevel))).flat();
  });

  test.each([
    [1, 292, 187, 129, 81],
    [2, 485, 349, 257, 181],
    [3, 969, 817, 658, 548],
  ])("up to HSK %i", (level, all, one, two, three) => {
    const pool = gameWords(cards, level).filter((card) => card.say === null);
    const choices = pool.map(
      (target) =>
        new Set(
          pool
            .filter(
              (other) =>
                soundAlike(target, other) ||
                (other.pinyin !== target.pinyin &&
                  other.word !== target.word &&
                  lookAlike(target, other, chars)),
            )
            .map((other) => other.word),
        ).size,
    );
    expect([
      pool.length,
      ...[1, 2, 3].map((k) => choices.filter((n) => n >= k).length),
    ]).toEqual([all, one, two, three]);
  });
});

// The boards of Pairs and what the game keeps (docs/vocabulary.md 5.7).

import { describe, expect, test } from "vitest";
import groups from "../../../data/content/characters/groups.json";
import { gameWords, senses } from "./games";
import {
  NEW_PAIRS,
  pairAnswered,
  pairBoards,
  pairsDone,
  pairsStep,
  retryBoard,
  type Alikes,
  type Board,
  type PairWord,
} from "./gamesPairs";
import { lookAlike, lookalikeChars } from "./gamesSounds";
import { synonymGroups, wordsOfLevel, type Card } from "./words";

const word = (
  id: string,
  gloss: string,
  pos = "noun",
  meanings: string[] = [gloss],
): PairWord => ({
  id,
  word: id,
  level: 1,
  pinyin: id,
  gloss,
  pos,
  meanings,
});
const alikes: Alikes = {
  synonyms: [["甲", "乙"]],
  chars: lookalikeChars([["大", "天"]]),
};
const inOrder = () => 0.999;
const ids = (board: Board | undefined) =>
  board?.words.map((w) => w.id).join(" ");

const PLAIN = Array.from("一二三四五六七八九十").map((id, i) =>
  word(id, `number${String(i)}`),
);

test("two boards of five from the head of the list, each with a spare", () => {
  const pool = [...PLAIN, word("百", "hundred"), word("千", "thousand")];
  const boards = pairBoards(pool, 1, alikes, inOrder);
  expect(boards.map(ids)).toEqual(["一 二 三 四 五", "六 七 八 九 十"]);
  for (const board of boards) expect(board.spare?.id).toMatch(/百|千/);
});

test("words that could be taken for each other never share a board", () => {
  const pool = [
    word("甲", "shell"),
    // Its synonym group, its gloss, a sense of it and a word inside it.
    word("乙", "second"),
    word("丙", "shell"),
    word("丁", "nail", "noun", ["nail", "shells"]),
    word("甲虫", "beetle"),
    ...PLAIN,
  ];
  const [first] = pairBoards(pool, 1, alikes, inOrder);
  expect(ids(first)).toBe("甲 一 二 三 四");
});

test("at step 1 none shares a character or looks alike", () => {
  const pool = [
    word("电话", "telephone"),
    word("电脑", "computer"),
    word("大", "big"),
    word("天", "sky"),
    ...PLAIN,
  ];
  const [first] = pairBoards(pool, 1, alikes, inOrder);
  expect(ids(first)).toBe("电话 大 一 二 三");
});

test("at step 2 one couple does, and no other word", () => {
  const pool = [
    ...PLAIN.slice(0, 2),
    word("电话", "telephone"),
    word("汽车", "car"),
    word("电脑", "computer"),
    word("汽水", "soda"),
    ...PLAIN.slice(2),
  ];
  const [first] = pairBoards(pool, 2, alikes, inOrder);
  expect(ids(first)).toBe("电话 电脑 一 二 汽车");
});

test("at step 2 with no couple, five unlike words", () => {
  const [first] = pairBoards(PLAIN, 2, alikes, inOrder);
  expect(ids(first)).toBe("一 二 三 四 五");
});

test("at step 3 as many look alike as there are", () => {
  const pool = [
    word("电话", "telephone"),
    ...PLAIN,
    word("电脑", "computer"),
    word("电视", "television"),
  ];
  const [first] = pairBoards(pool, 3, alikes, inOrder);
  expect(ids(first)).toBe("电话 电脑 电视 一 二");
});

test("a list too short makes what it can", () => {
  const boards = pairBoards(PLAIN.slice(0, 3), 1, alikes, inOrder);
  expect(boards.map(ids)).toEqual(["一 二 三"]);
  expect(boards[0]?.spare).toBeUndefined();
});

test("the spare is of a part of speech of the board", () => {
  const pool = [...PLAIN, word("跑", "run", "verb"), word("百", "hundred")];
  const [first] = pairBoards(pool, 1, alikes, () => 0);
  expect(first?.spare?.id).toBe("百");
});

describe("the missed words again", () => {
  const joined = PLAIN.slice(5);

  test("five at most", () => {
    const board = retryBoard(PLAIN.slice(0, 7), [], PLAIN, alikes, inOrder);
    expect(ids(board)).toBe("一 二 三 四 五");
  });

  test("made up to three with words already joined", () => {
    const pool = [...PLAIN, word("百", "hundred")];
    const board = retryBoard(PLAIN.slice(0, 1), joined, pool, alikes, inOrder);
    expect(ids(board)).toBe("一 六 七");
    expect(board.spare?.id).not.toBe("六");
    expect(board.words).not.toContain(board.spare);
  });

  test("never two that could be taken for each other", () => {
    const missed = [word("甲", "shell"), word("乙", "second")];
    expect(ids(retryBoard(missed, [], [], alikes, inOrder))).toBe("甲");
  });
});

test("the first answer to a word is kept, and the step per level", () => {
  const answered = pairAnswered(NEW_PAIRS, "一", true, 5);
  expect(answered.seen).toEqual({ 一: { at: 5, missed: true } });
  const once = pairsDone(answered, 2, 9, 10);
  expect(pairsStep(once, 2)).toBe(1);
  const twice = pairsDone(once, 2, 8, 10);
  expect(pairsStep(twice, 2)).toBe(2);
  expect(pairsStep(twice, 3)).toBe(1);
  expect(pairsStep(pairsDone(twice, 2, 4, 10), 2)).toBe(1);
});

test("over the real words, no board holds two that could be confused", async () => {
  const cards = (await Promise.all([1, 2, 3].map(wordsOfLevel))).flat();
  const real: Alikes = {
    synonyms: await synonymGroups(),
    chars: lookalikeChars(groups.lookalikes),
  };
  let seed = 11;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const clashes = (a: Card, b: Card) =>
    a.word.includes(b.word) ||
    b.word.includes(a.word) ||
    senses(a).some((sense) => senses(b).includes(sense)) ||
    real.synonyms.some((g) => g.includes(a.id) && g.includes(b.id));
  const shares = (a: Card, b: Card) =>
    Array.from(a.word).some((c) => b.word.includes(c)) ||
    lookAlike(a, b, real.chars);
  const pool = gameWords(cards, 3);
  for (let round = 0; round < 60; round++) {
    const step = (round % 3) + 1;
    const ranked = [...pool].sort(() => random() - 0.5);
    for (const { words, spare } of pairBoards(ranked, step, real, random)) {
      expect(words).toHaveLength(5);
      const all = spare ? [...words, spare] : words;
      expect(all).toHaveLength(6);
      let couples = 0;
      all.forEach((a, i) => {
        all.slice(i + 1).forEach((b) => {
          expect(clashes(a, b), `${a.id} ${b.id}`).toBe(false);
          if (words.includes(a) && words.includes(b) && shares(a, b)) couples++;
        });
      });
      if (step === 1) expect(couples).toBe(0);
      if (step === 2) expect(couples).toBe(1);
      if (step === 3) expect(couples).toBeGreaterThan(0);
    }
  }
});

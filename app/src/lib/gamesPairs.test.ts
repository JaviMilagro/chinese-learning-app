// The boards of Pairs and what the game keeps (docs/vocabulary.md 5.7).

import { describe, expect, test } from "vitest";
import groups from "../../../data/content/characters/groups.json";
import { drawWords, gameWords, senses, type WordItem } from "./games";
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
import {
  against,
  inTurn,
  NOW,
  rowsOfKinds,
  seeded,
  weighed,
  WORD_KINDS,
} from "./testing";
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

test("at step 2 a shared character makes a couple too", () => {
  // 学生 and 生日 differ in both places: not alike, but each has 生.
  const pool = [
    word("学生", "student"),
    ...PLAIN.slice(0, 5),
    word("生日", "birthday"),
  ];
  const [first] = pairBoards(pool, 2, alikes, inOrder);
  expect(ids(first)).toBe("学生 生日 一 二 三");
});

test("a partner is found however far down the order it is", () => {
  const many = Array.from({ length: 45 }, (_, i) =>
    word(String.fromCodePoint(0x5200 + i), `thing${String(i)}`),
  );
  const pool = [word("电话", "telephone"), ...many, word("电脑", "computer")];
  for (const step of [2, 3]) {
    const [first] = pairBoards(pool, step, alikes, inOrder);
    expect(first?.words.slice(0, 2).map((w) => w.id)).toEqual(["电话", "电脑"]);
  }
});

test("no partner of a lower level, and none that is mastered", () => {
  const head = { ...word("电话", "telephone"), level: 2 };
  const lower = { ...word("电脑", "computer"), level: 1 };
  const later = { ...word("电视", "television"), level: 2 };
  const pool = [head, ...PLAIN, lower, later];
  const [first] = pairBoards(pool, 2, alikes, inOrder);
  expect(ids(first)).toBe("电话 电视 一 二 三");
  const [other] = pairBoards(
    [head, ...PLAIN, later],
    2,
    alikes,
    inOrder,
    new Set(["电视"]),
  );
  expect(ids(other)).toBe("电话 一 二 三 四");
});

test("a couple never brings a word that clashes with one on the board", () => {
  const pool = [
    word("学", "to study"),
    word("电学", "electricity"),
    word("电话", "telephone"),
    ...PLAIN,
  ];
  const [first] = pairBoards(pool, 3, alikes, inOrder);
  expect(ids(first)).toBe("学 电话 一 二 三");
});

test("at step 3 a first word with one partner gets it", () => {
  const pool = [word("电话", "telephone"), ...PLAIN, word("电脑", "computer")];
  const [first] = pairBoards(pool, 3, alikes, inOrder);
  expect(ids(first)).toContain("电话 电脑");
});

test("at step 3 a shared character alone is no couple", () => {
  const pool = [word("学生", "student"), ...PLAIN, word("生日", "birthday")];
  const [first] = pairBoards(pool, 3, alikes, inOrder);
  expect(ids(first)).toBe("学生 一 二 三 四");
});

test("a partner shares nothing with the board's other words", () => {
  // 电书 looks like 电话 and comes first, but has the 书 of 图书馆.
  const pool = [
    word("图书馆", "library"),
    word("电话", "telephone"),
    ...PLAIN,
    word("电书", "e-book"),
    word("电脑", "computer"),
  ];
  const [first] = pairBoards(pool, 3, alikes, inOrder);
  expect(ids(first)).toBe("图书馆 电话 电脑 一 二");
});

test("with every word mastered a board still gets its couple", () => {
  // The first mastered word is the only one taken until no other can fill the
  // board: then the next may bring its partner.
  const pool = [
    PLAIN[0] as PairWord,
    word("电话", "telephone"),
    word("电脑", "computer"),
    ...PLAIN.slice(1),
  ];
  const all = new Set(pool.map((each) => each.id));
  const [first] = pairBoards(pool, 2, alikes, inOrder, all);
  expect(ids(first)).toBe("一 电话 电脑 二 三");
});

test("the ten words of a round never clash, over both boards", () => {
  const pool = [
    word("学", "to study"),
    ...PLAIN.slice(0, 4),
    word("学习", "learning"),
    ...PLAIN.slice(4),
  ];
  const boards = pairBoards(pool, 1, alikes, inOrder);
  const all = boards.flatMap((board) => board.words.map((w) => w.id));
  expect(all).toContain("学");
  expect(all).not.toContain("学习");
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
  expect(ids(first)).toBe("一 二 电话 电脑 汽车");
});

test("at step 2 with no couple, five unlike words", () => {
  const [first] = pairBoards(PLAIN, 2, alikes, inOrder);
  expect(ids(first)).toBe("一 二 三 四 五");
});

test("at step 3 two couples, and no more", () => {
  const pool = [
    word("电话", "telephone"),
    word("汽车", "car"),
    word("书店", "bookshop"),
    ...PLAIN,
    word("电脑", "computer"),
    word("电视", "television"),
    word("汽水", "soda"),
    word("书包", "satchel"),
  ];
  const [first] = pairBoards(pool, 3, alikes, inOrder);
  // 书店 comes alone: its partner would be a third couple.
  expect(ids(first)).toBe("电话 电脑 汽车 汽水 书店");
});

test("a list too short makes what it can", () => {
  const boards = pairBoards(PLAIN.slice(0, 3), 1, alikes, inOrder);
  expect(boards.map(ids)).toEqual(["一 二 三"]);
  expect(boards[0]?.spare).toBeUndefined();
});

test("the spare is of a part of speech of the board", () => {
  const pool = [...PLAIN, word("跑", "run", "verb"), word("百", "hundred")];
  const [first] = pairBoards(pool, 1, alikes, inOrder);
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

  test("the spare is neither missed nor joined", () => {
    // Joined and not needed to make up three.
    const made = retryBoard(
      PLAIN.slice(0, 1),
      PLAIN.slice(1, 4),
      [...PLAIN.slice(1, 4), word("百", "hundred")],
      alikes,
      inOrder,
    );
    expect(made.spare?.id).toBe("百");
    // Missed and past the five.
    const full = retryBoard(
      PLAIN.slice(0, 7),
      [],
      [...PLAIN.slice(0, 7), word("百", "hundred")],
      alikes,
      inOrder,
    );
    expect(full.spare?.id).toBe("百");
  });

  test("never two that could be taken for each other", () => {
    const missed = [word("甲", "shell"), word("乙", "second")];
    expect(ids(retryBoard(missed, [], [], alikes, inOrder))).toBe("甲");
  });
});

test("the first answer to a word is kept, and the step per level", () => {
  const answered = pairAnswered(NEW_PAIRS, "一", true);
  expect(answered.seen).toEqual({ 一: { missed: true } });
  const once = pairsDone(answered, 2, 9, 10);
  expect(pairsStep(once, 2)).toBe(1);
  const twice = pairsDone(once, 2, 8, 10);
  expect(pairsStep(twice, 2)).toBe(2);
  expect(pairsStep(twice, 3)).toBe(1);
  expect(pairsStep(pairsDone(twice, 2, 4, 10), 2)).toBe(1);
});

// Every card, what tells them apart, and a seeded source of numbers.
async function realWords(seed: number) {
  const cards = (await Promise.all([1, 2, 3].map(wordsOfLevel))).flat();
  const real: Alikes = {
    synonyms: await synonymGroups(),
    chars: lookalikeChars(groups.lookalikes),
  };
  let at = seed;
  const random = () => (at = (at * 48271) % 2147483647) / 2147483647;
  return { cards, real, random };
}

test("over the real words, no board holds two that could be confused", async () => {
  const { cards, real, random } = await realWords(11);
  const clashes = (a: Card, b: Card) =>
    a.word.includes(b.word) ||
    b.word.includes(a.word) ||
    senses(a).some((sense) => senses(b).includes(sense)) ||
    real.synonyms.some((g) => g.includes(a.id) && g.includes(b.id));
  const shares = (a: Card, b: Card) =>
    Array.from(a.word).some((c) => b.word.includes(c)) ||
    lookAlike(a, b, real.chars);
  const pool = gameWords(cards, 3);
  // A board of step 2 or 3 has none where no word near in the order is alike.
  const found = [0, 0];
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
      if (step === 2) expect(couples).toBeLessThan(2);
      if (step > 1 && couples > 0) found[step - 2] = (found[step - 2] ?? 0) + 1;
    }
  }
  // Most of the 40 boards of each step have.
  for (const boards of found) expect(boards).toBeGreaterThan(20);
});

// The rule that two words of one gloss are never together is that of a shared
// meaning: no pair of real words needs one of its own.
test("over the real words, those with one gloss share a meaning", async () => {
  const cards = (await Promise.all([1, 2, 3].map(wordsOfLevel))).flat();
  const glosses = new Map<string, Card>();
  for (const card of gameWords(cards, 3)) {
    const other = glosses.get(card.gloss.toLowerCase());
    if (other)
      expect(
        senses(card).some((sense) => senses(other).includes(sense)),
        `${card.id} and ${other.id} need a rule of their own`,
      ).toBe(true);
    else glosses.set(card.gloss.toLowerCase(), card);
  }
});

// Step 3 takes the words that look alike more often, so over HSK 3 it needs
// too many rounds to be a quick test.
test.each([
  [1, 3],
  [3, 1],
])(
  "over many rounds up to HSK %i at step %i, every word comes up",
  async (level, step) => {
    const { cards, real, random } = await realWords(7);
    const pool = gameWords(cards, level);
    const seen = new Set<string>();
    // Enough that a word left out is one that the draw never takes.
    const rounds = pool.length * 2;
    for (let round = 0; round < rounds; round++) {
      const order = drawWords(pool, {
        level,
        items: [],
        missed: new Set(),
        random,
      });
      for (const board of pairBoards(order, step, real, random))
        for (const { id } of board.words) seen.add(id);
    }
    expect(pool.filter((card) => !seen.has(card.id))).toEqual([]);
  },
  60_000,
);

// docs/srs.md, Which words a round takes, on the boards.
async function hsk1Boards() {
  const { cards, real } = await realWords(3);
  const pool = gameWords(cards, 1);
  return (items: WordItem[], random: () => number) =>
    pairBoards(
      drawWords(pool, {
        level: 1,
        items,
        missed: new Set(),
        now: NOW,
        random,
      }),
      1,
      real,
      random,
    ).flatMap((board) => board.words.map((w) => w.id));
}

test("the words of the boards come by their weight", async () => {
  const boards = await hsk1Boards();
  const ids = gameWords(await wordsOfLevel(1), 1).map((card) => card.id);
  const kinds = inTurn(ids, WORD_KINDS);
  const items = rowsOfKinds(kinds);
  weighed(against(1_500, kinds, (random) => boards(items, random)));
}, 30_000);

test("with every word mastered, a round is still ten words, none twice", async () => {
  const boards = await hsk1Boards();
  const items = rowsOfKinds(
    new Map((await wordsOfLevel(1)).map((card) => [card.id, "mastered"])),
  );
  const random = seeded(4);
  for (let round = 0; round < 50; round++)
    expect(new Set(boards(items, random)).size).toBe(10);
});

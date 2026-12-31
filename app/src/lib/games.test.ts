// What the Vocabulary games share (docs/vocabulary.md 5.7).

import { describe, expect, test } from "vitest";
import {
  chooseRound,
  decayedPairs,
  missedPair,
  NO_PAIRS,
  nextSentenceStep,
  sentenceRoundSize,
  sentenceStep,
  startedKeys,
  nextToneStep,
  pairIndex,
  pairTones,
  turnOf,
  type History,
  type WordItem,
  gameWords,
  rankWords,
  roundLine,
  senses,
} from "./games";
import { NEW_STATE } from "./srs";

const item = (id: string, level = 2) => ({ id, level });
// Which items a round of `size` takes, whatever its order.
const taken = (
  pool: ReturnType<typeof item>[],
  size: number,
  history: History = {},
  started: string[] = [],
) =>
  chooseRound(pool, {
    level: 2,
    size,
    history,
    started: ({ id }) => started.includes(id),
    random: () => 0.5,
  })
    .map(({ id }) => id)
    .sort()
    .join("");

test("first what was not seen, then what was missed, then what is oldest", () => {
  const pool = ["a", "b", "c", "d"].map((id) => item(id));
  const history = {
    a: { at: 1, missed: false },
    b: { at: 9, missed: true },
    c: { at: 5, missed: false },
  };
  expect(taken(pool, 1, history)).toBe("d");
  expect(taken(pool, 2, history)).toBe("bd");
  expect(taken(pool, 3, history)).toBe("abd");
  // A round never says "nothing left".
  expect(taken(pool, 9, history)).toBe("abcd");
});

test("among equals, the learner's own level first, then what is started", () => {
  const pool = [item("a", 1), item("b"), item("c"), item("d", 1)];
  expect(taken(pool, 2)).toBe("bc");
  expect(taken(pool, 1, {}, ["c"])).toBe("c");
  expect(taken(pool, 3, {}, ["d"])).toBe("bcd");
  // Started counts only among those not seen: of two seen, the older one.
  const seen = { b: { at: 2, missed: false }, c: { at: 1, missed: false } };
  expect(taken([item("b"), item("c")], 1, seen, ["b"])).toBe("c");
});

test("a missed item comes back once, and the count stays at the round's size", () => {
  const items = ["a", "b"];
  expect(turnOf(items, ["a"], 0)).toEqual({
    item: "a",
    again: false,
    count: 1,
  });
  expect(turnOf(items, ["a"], 2)).toEqual({
    item: "a",
    again: true,
    count: 2,
  });
});

test.each([
  [1, 2, true, 2],
  [1, 2, false, 3],
  [1, 3, true, 1],
  [2, 2, true, 3],
  [2, 3, true, 2],
  [2, 6, true, 1],
  [3, 5, true, 3],
  [3, 6, true, 2],
  [3, 6, false, 1],
] as const)(
  "tones at step %i with %i misses, a pair mixed up: %s, goes to %i",
  (step, misses, pair, next) => {
    expect(nextToneStep(step, misses, pair)).toBe(next);
  },
);

test("sentences: up after two good rounds in a row, down after one bad one", () => {
  // A level starts at its lowest step.
  const first = nextSentenceStep(3, undefined, 8, 10);
  expect(first).toEqual({ step: 3, good: 1 });
  expect(nextSentenceStep(3, first, 8, 10)).toEqual({ step: 4, good: 0 });
  // A middling round breaks the row.
  expect(nextSentenceStep(3, first, 7, 10)).toEqual({ step: 3, good: 0 });
  expect(nextSentenceStep(3, { step: 5, good: 1 }, 2, 5)).toEqual({
    step: 4,
    good: 0,
  });
});

test("sentences: each level keeps to its own steps", () => {
  expect(nextSentenceStep(1, { step: 3, good: 1 }, 10, 10).step).toBe(3);
  expect(nextSentenceStep(2, { step: 2, good: 0 }, 0, 10).step).toBe(2);
  // A kept step outside them is brought inside.
  expect(nextSentenceStep(2, { step: 6, good: 0 }, 5, 10).step).toBe(5);
  expect(nextSentenceStep(9, undefined, 5, 10).step).toBe(1);
});

test("a pair counts from its second miss, up to six", () => {
  const two = pairIndex(3, 2);
  expect(two).toBe(pairIndex(2, 3));
  let pairs = missedPair(NO_PAIRS, two);
  expect(pairTones(pairs)).toEqual([]);
  pairs = missedPair(pairs, two);
  expect(pairTones(pairs)).toEqual([2, 3]);
  for (let i = 0; i < 9; i++) pairs = missedPair(pairs, two);
  expect(pairs[two]).toBe(6);
});

test("the pair mixed up most, and the second if it counts too", () => {
  expect(pairTones([2, 0, 0, 0, 0, 1])).toEqual([1, 2]);
  expect(pairTones([2, 3, 0, 0, 0, 4])).toEqual([1, 3, 4]);
});

test("after a round, a pair with no miss drops by 1", () => {
  expect(decayedPairs([3, 3, 0, 0, 0, 0], new Set([1]))).toEqual([
    2, 3, 0, 0, 0, 0,
  ]);
});

test("sentences: longer steps have shorter rounds", () => {
  expect([1, 2, 3, 4, 5, 6].map(sentenceRoundSize)).toEqual([
    10, 10, 10, 8, 6, 5,
  ]);
  expect(sentenceRoundSize(9)).toBe(10);
});

test("sentences: a level begins at its lowest step", () => {
  expect([1, 2, 3].map((level) => sentenceStep(level))).toEqual([1, 2, 3]);
  expect(sentenceStep(3, 9)).toBe(6);
  expect(sentenceStep(9, 4)).toBe(1);
});

test("the words started", () => {
  expect(
    startedKeys([
      { itemKey: "started", startedAt: "2026-12-01" },
      { itemKey: "saved", startedAt: null },
      // A later sense is the same word.
      { itemKey: "过去|guòqù@3", startedAt: "2026-12-01" },
    ]),
  ).toEqual(new Set(["started", "过去|guòqù@3", "过去|guòqù"]));
});

describe("the words of Bubbles and Pairs", () => {
  const word = (id: string, level = 2, pinyin = id) => ({
    id,
    level,
    word: id,
    pinyin,
  });

  test("one for each written word and pinyin, up to the level", () => {
    const later = { ...word("过去", 3, "guòqù"), id: "past" };
    const cards = [
      later,
      { ...word("过去", 2, "guòqù"), id: "go over" },
      word("长", 2, "cháng"),
      { ...word("长", 2, "zhǎng"), id: "grow" },
      word("高", 4),
    ];
    expect(gameWords(cards, 3).map((w) => w.id)).toEqual([
      "go over",
      "长",
      "grow",
    ]);
  });

  // docs/srs.md, Which words a round takes.
  const now = new Date(2026, 2, 10, 12);
  const row = (itemKey: string, more: Partial<WordItem> = {}): WordItem => ({
    ...NEW_STATE,
    startedAt: "2026-03-01T00:00:00Z",
    itemKey,
    ...more,
  });
  const dated = (...days: number[]) => ({
    rightDates: days.map((day) => `2026-03-${String(day).padStart(2, "0")}`),
  });
  // In the order given, so that only the ranks can change it.
  const order = (
    ids: string[],
    items: WordItem[],
    history: History = {},
    level = 2,
  ) =>
    rankWords(
      ids.map((id) => word(id, id.endsWith("lower") ? 1 : 2)),
      { level, items, history, now, random: () => 0.999 },
    ).map((w) => w.id);

  test("a word with two senses counts the row with more days", () => {
    // "two" has two days under one sense and one under the other.
    for (const [one, other] of [
      ["two", "two@2"],
      ["two@2", "two"],
    ] as const) {
      const items = [
        row(one, dated(8, 9)),
        row(other, dated(2)),
        row("one-waiting", dated(3)),
      ];
      expect(order(["one-waiting", "two"], items)).toEqual([
        "two",
        "one-waiting",
      ]);
    }
  });

  test("days under way, then started, then new, then the rest", () => {
    const ids = [
      "mastered",
      "today",
      "new-lower",
      "new-own",
      "started",
      "missed",
      "one-recent",
      "one-waiting",
      "two",
    ];
    const items = [
      row("mastered", { intervalDays: 21 }),
      row("today", dated(10)),
      row("started"),
      row("missed", { missedDate: "2026-03-09" }),
      row("one-recent", dated(9)),
      row("one-waiting", dated(3)),
      row("two", dated(4, 9)),
    ];
    const history = {
      today: { at: 2, missed: false },
      mastered: { at: 1, missed: false },
    };
    expect(order(ids, items, history)).toEqual([
      "two",
      "one-waiting",
      "one-recent",
      "missed",
      "started",
      "new-own",
      "new-lower",
      "mastered",
      "today",
    ]);
  });

  test("a day before a miss does not count, nor does a shown new word", () => {
    const items = [row("missed", { ...dated(5, 6), missedDate: "2026-03-08" })];
    const history = { shown: { at: 1, missed: true } };
    expect(order(["shown", "unseen", "missed"], items, history)).toEqual([
      "missed",
      "unseen",
      "shown",
    ]);
  });

  test("a word started or mastered through a later sense is that word", () => {
    const items = [
      row("known@3", { intervalDays: 30 }),
      row("begun@2", { startedAt: "2026-03-01T00:00:00Z" }),
    ];
    expect(order(["known", "unseen", "begun"], items)).toEqual([
      "begun",
      "unseen",
      "known",
    ]);
  });

  test("words that rank alike come in any order", () => {
    const words = [word("a"), word("b")];
    const first = (random: number) =>
      rankWords(words, {
        level: 2,
        history: {},
        items: [],
        random: () => random,
      })[0]?.id;
    expect([first(0), first(0.999)]).toEqual(["b", "a"]);
  });

  test("what two cards can be answered with", () => {
    expect(
      senses({
        gloss: "to watch",
        meanings: ["the watches (timepiece); a box"],
      }),
    ).toEqual(["watch", "watch", "box"]);
  });

  test.each([
    [1, 2, true, "Next round: closer words"],
    [2, 1, true, "Next round: easier words"],
    [2, 2, true, "Next round: new words"],
    [2, 2, false, "Next round: words from a while back"],
  ])("from step %i to %i", (before, after, unseen, line) => {
    expect(roundLine(before, after, "words", unseen)).toBe(line);
  });
});

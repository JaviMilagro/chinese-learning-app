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
  gameWords,
  rankWords,
  roundLine,
  senses,
} from "./games";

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

  test("studied and not got right lately, then new, then the longest ago", () => {
    const DAY = 24 * 60 * 60 * 1000;
    const now = 10 * DAY;
    const words = [
      "right-lately",
      "right-before",
      "new-lower",
      "new-own",
      "studied-new",
      "right-long-ago",
      "missed",
      "other-old",
    ].map((id) => word(id, id === "new-lower" ? 1 : 2));
    const ranked = rankWords(words, {
      level: 2,
      now,
      // In the order given, so that only the ranks can change it.
      random: () => 0.999,
      started: new Set([
        "right-lately",
        "studied-new",
        "right-long-ago",
        "missed",
      ]),
      history: {
        "right-lately": { at: now - DAY, missed: false },
        "right-long-ago": { at: now - 4 * DAY, missed: false },
        missed: { at: now - DAY, missed: true },
        "right-before": { at: now - 5 * DAY, missed: false },
        "other-old": { at: now - 6 * DAY, missed: true },
      },
    });
    expect(ranked.map((w) => w.id)).toEqual([
      "missed",
      "studied-new",
      "right-long-ago",
      "new-own",
      "new-lower",
      "other-old",
      "right-before",
      "right-lately",
    ]);
  });

  test("among those studied, the longest ago first", () => {
    const words = [word("a"), word("b")];
    const ranked = rankWords(words, {
      level: 2,
      // Both long enough ago to be asked again.
      now: 1_000_000_000,
      started: new Set(["a", "b"]),
      history: { a: { at: 2, missed: false }, b: { at: 1, missed: false } },
      random: () => 0.999,
    });
    expect(ranked.map((w) => w.id)).toEqual(["b", "a"]);
  });

  test("words that rank alike come in any order", () => {
    const words = [word("a"), word("b")];
    const first = (random: number) =>
      rankWords(words, {
        level: 2,
        history: {},
        started: new Set(),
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

// What the Vocabulary games share (docs/vocabulary.md 5.7).

import { describe, expect, test } from "vitest";
import {
  decayedPairs,
  drawn,
  drawnRound,
  missedPair,
  NO_PAIRS,
  nextSentenceStep,
  sentenceRoundSize,
  sentenceStep,
  masteredKeys,
  nextToneStep,
  pairIndex,
  pairTones,
  turnOf,
  type WordItem,
  drawWords,
  gameWords,
  remembered,
  roundLine,
  senses,
} from "./games";
import { NEW_STATE } from "./srs";
import { rates, seeded } from "./testing";

test("each item comes first with a chance in proportion to its weight", () => {
  const weights: Record<string, number> = { a: 0.05, b: 0.25, c: 1, d: 3 };
  const first = rates(40_000, (random) =>
    drawn(Object.keys(weights), (id) => weights[id] ?? 0, random).slice(0, 1),
  );
  for (const [id, weight] of Object.entries(weights))
    expect(Math.abs(first(id) - weight / 4.3), id).toBeLessThan(0.015);
});

test("a draw is the whole list, and a round is full however light it is", () => {
  const pool = Array.from({ length: 30 }, (_, i) => String(i));
  // 0.0125: a mastered word of a lower level, whose key would run down to 0.
  const light = () => 0.0125;
  expect(new Set(drawn(pool, light, seeded(2))).size).toBe(30);
  expect(new Set(drawnRound(pool, 10, light, seeded(3))).size).toBe(10);
  expect(drawnRound(pool.slice(0, 4), 10, light, seeded(3))).toHaveLength(4);
  const first = rates(2_000, (random) =>
    drawn(pool, light, random).slice(0, 1),
  );
  expect(Math.max(...pool.map(first))).toBeLessThan(0.07);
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

test("the words mastered", () => {
  const row = (itemKey: string, intervalDays: number) => ({
    ...NEW_STATE,
    itemKey,
    intervalDays,
  });
  expect(
    masteredKeys([
      row("mastered", 21),
      row("started", 4),
      // A later sense is the same word.
      row("过去|guòqù@3", 30),
    ]),
  ).toEqual(new Set(["mastered", "过去|guòqù@3", "过去|guòqù"]));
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
  const PAST = "2026-03-02T00:00:00.000Z";
  const FUTURE = "2026-04-01T00:00:00.000Z";
  const row = (itemKey: string, more: Partial<WordItem> = {}): WordItem => ({
    ...NEW_STATE,
    startedAt: PAST,
    dueAt: FUTURE,
    itemKey,
    ...more,
  });
  const dated = (...days: number[]) => ({
    rightDates: days.map((day) => `2026-03-${String(day).padStart(2, "0")}`),
  });
  const mastered = { intervalDays: 21, lastReviewedAt: PAST };

  // How often the word `id` is drawn before a word never met, of its level
  // unless said: its weight over its weight and 1.
  const against = (
    items: WordItem[],
    {
      id = "w",
      level = 2,
      missed = [] as string[],
      right = [] as string[],
    } = {},
  ) =>
    rates(20_000, (random) =>
      drawWords([word(id), word("plain")], {
        level,
        items,
        missed: new Set(missed),
        right: new Set(right),
        now,
        random,
      })
        .slice(0, 1)
        .map((w) => w.id),
    )(id);
  const share = (weight: number) => weight / (weight + 1);

  // docs/srs.md: Bubbles cannot give the third right day.
  test("right in Bubbles today counts, though no day was stored", () => {
    const items = [row("w", dated(4, 9))];
    expect(
      Math.abs(against(items, { right: ["w"] }) - share(0.25)),
    ).toBeLessThan(0.02);
  });

  test.each<[string, number, WordItem[], string[]?]>([
    ["never met", 1, []],
    ["started, no day", 1, [row("w")]],
    ["saved, not started", 1, [row("w", { startedAt: null })]],
    ["one right day, before today", 1, [row("w", dated(9))]],
    ["two right days, before today", 1, [row("w", dated(4, 9))]],
    ["right today", 0.25, [row("w", dated(10))]],
    ["two days, the last today", 0.25, [row("w", dated(4, 10))]],
    ["missed", 3, [row("w", { missedDate: "2026-03-10" })]],
    [
      "missed, days before it only",
      3,
      [row("w", { ...dated(5), missedDate: "2026-03-08" })],
    ],
    [
      "right since the miss",
      1,
      [row("w", { ...dated(9), missedDate: "2026-03-08" })],
    ],
    ["a new word the device missed", 3, [], ["w"]],
    ["a started word goes by its row", 1, [row("w")], ["w"]],
    ["missed, only a later sense started", 3, [row("w@3")], ["w"]],
    ["mastered", 0.05, [row("w", mastered)]],
    ["mastered, right today", 0.05, [row("w", { ...mastered, ...dated(10) })]],
    [
      "mastered, missed and due",
      3,
      [row("w", { ...mastered, missedDate: "2026-03-09", dueAt: PAST })],
    ],
    [
      "mastered, missed and not due",
      0.05,
      [row("w", { ...mastered, missedDate: "2026-03-09" })],
    ],
    [
      "mastered, missed, then right again",
      0.05,
      [
        row("w", {
          ...mastered,
          ...dated(10),
          missedDate: "2026-03-09",
          dueAt: PAST,
        }),
      ],
    ],
    [
      "mastered in Review after its miss, and due for its check",
      0.05,
      [
        row("w", {
          intervalDays: 30,
          lastReviewedAt: "2026-02-01T00:00:00.000Z",
          missedDate: "2026-01-01",
          dueAt: PAST,
        }),
      ],
    ],
    ["mastered through a later sense", 0.05, [row("w@3", mastered)]],
    [
      "missed in one sense, right since in another",
      1,
      [row("w", { missedDate: "2026-03-08" }), row("w@2", dated(9))],
    ],
  ])("%s weighs %s", (_, weight, items, missed = []) => {
    expect(Math.abs(against(items, { missed }) - share(weight))).toBeLessThan(
      0.02,
    );
  });

  // Being close to mastered draws no word more often.
  test("a word with days under way comes as often as one with none", () => {
    for (const days of [dated(9), dated(3, 9)])
      expect(Math.abs(against([row("w", days)]) - 0.5)).toBeLessThan(0.02);
  });

  test("a word of a level under the learner's weighs a quarter", () => {
    expect(Math.abs(against([], { id: "lower", level: 2 }) - 0.5)).toBeLessThan(
      0.02,
    );
    const lower = rates(20_000, (random) =>
      drawWords([word("lower", 1), word("own")], {
        level: 2,
        items: [],
        missed: new Set(),
        random,
      })
        .slice(0, 1)
        .map((w) => w.id),
    )("lower");
    expect(Math.abs(lower - share(0.25))).toBeLessThan(0.02);
  });

  test("the device remembers misses, and what Bubbles had right today", () => {
    const seen = (id: string, missed: boolean) => ({
      seen: { [id]: { missed } },
    });
    const bubbles = {
      seen: {
        a: { missed: true, on: "2026-03-10" },
        today: { missed: false, on: "2026-03-10" },
        before: { missed: false, on: "2026-03-09" },
        undated: { missed: false },
      },
    };
    const known = remembered(
      {
        bubbles,
        pairs: { seen: { b: { missed: true }, c: { missed: false } } },
        tones: seen("tones", true),
      },
      {
        asked: [],
        pending: null,
        dismissed: [],
        missed: { date: "2026-03-01", ids: ["d"] },
      },
      "2026-03-10",
    );
    expect(known.missed).toEqual(new Set(["a", "b", "d"]));
    expect(known.right).toEqual(new Set(["today"]));
    expect(remembered(null, null, "2026-03-10")).toEqual({
      missed: new Set(),
      right: new Set(),
    });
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
    [1, 2, "Next round: closer words"],
    [2, 1, "Next round: easier words"],
    [2, 2, "Next round: a new mix"],
  ])("from step %i to %i", (before, after, line) => {
    expect(roundLine(before, after, "words")).toBe(line);
  });
});

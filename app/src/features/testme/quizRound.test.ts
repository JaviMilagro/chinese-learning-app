// Choosing and marking questions: docs/test-me.md §1 and §5.6.

import { describe, expect, test } from "vitest";
import type { TestItem } from "../../lib/content-types";
import type { Skill } from "./picks";
import { canAsk, chooseQuestions, isRight } from "./quizRound";
import { quizOfLevel } from "./quizFile";
import { load } from "../../lib/strokes";

const item = (
  itemId: string,
  skill: Skill,
  vocabWordId: string | null = null,
) =>
  ({
    itemId,
    skill,
    options: [{ key: "A" }],
    prompt: {},
    review: { vocabWordId },
  }) as unknown as TestItem;

const many = (skill: Skill, n: number) =>
  Array.from({ length: n }, (_, i) => item(`${skill}${String(i)}`, skill));

const bySkill = (chosen: readonly TestItem[]) => {
  const counts: Partial<Record<Skill, number>> = {};
  for (const { skill } of chosen)
    if (skill) counts[skill] = (counts[skill] ?? 0) + 1;
  return counts;
};

// The same numbers each run.
const dice =
  (seed = 1) =>
  () =>
    (seed = (seed * 48271) % 2147483647) / 2147483647;

const SKILLS: Skill[] = ["reading", "pinyin", "grammar", "listening"];
const pool = SKILLS.flatMap((skill) => many(skill, 12));

describe("chooseQuestions", () => {
  test.each([
    [5, [1, 1, 1, 2]],
    [10, [2, 2, 3, 3]],
    [20, [5, 5, 5, 5]],
  ])("spreads %i questions evenly over the skills", (size, spread) => {
    for (let seed = 1; seed < 30; seed++) {
      const chosen = chooseQuestions(pool, SKILLS, size, new Set(), dice(seed));
      expect(Object.values(bySkill(chosen)).sort()).toEqual(spread);
      expect(new Set(chosen.map((c) => c.itemId)).size).toBe(size);
    }
  });

  test("asks only the ticked skills", () => {
    const chosen = chooseQuestions(pool, ["pinyin"], 10, new Set(), dice());
    expect(bySkill(chosen)).toEqual({ pinyin: 10 });
  });

  test("gives all there are, the other skills filling for a short one", () => {
    const short = [...many("reading", 1), ...many("pinyin", 6)];
    expect(
      bySkill(chooseQuestions(short, ["reading", "pinyin"], 5, new Set())),
    ).toEqual({ reading: 1, pinyin: 4 });
    expect(
      chooseQuestions(short, ["reading", "pinyin"], 20, new Set()),
    ).toHaveLength(7);
  });

  test("puts the questions not had yet first", () => {
    const had = new Set(many("reading", 9).map((i) => i.itemId));
    for (let seed = 1; seed < 30; seed++) {
      const chosen = chooseQuestions(
        many("reading", 12),
        ["reading"],
        5,
        had,
        dice(seed),
      );
      expect(chosen.filter((c) => !had.has(c.itemId))).toHaveLength(3);
    }
  });

  // Real chance: nearby seeds of `dice` start too much alike. Missing one of
  // four skills in 200 goes is less likely than 1 in 10^24.
  test("does not always give the extra question to the same skill", () => {
    const extra = new Set(
      Array.from({ length: 200 }, () => {
        const counts = bySkill(chooseQuestions(pool, SKILLS, 5, new Set()));
        return SKILLS.find((skill) => counts[skill] === 2);
      }),
    );
    expect(extra.size).toBe(SKILLS.length);
  });

  test("mixes the order and the choice", () => {
    const run = (seed: number) =>
      chooseQuestions(pool, SKILLS, 20, new Set(), dice(seed)).map(
        (c) => c.skill,
      );
    expect(run(1)).not.toEqual(run(2));
    // Not a fixed turn of the four skills.
    expect(run(1).slice(0, 4)).not.toEqual(run(1).slice(4, 8));
  });

  // Real chance again: the same five of 48 in 20 goes will not happen.
  test("asks different questions from one quiz to the next", () => {
    const seen = new Set(
      Array.from({ length: 20 }, () =>
        chooseQuestions(many("reading", 48), ["reading"], 5, new Set()),
      ).flatMap((chosen) => chosen.map((c) => c.itemId)),
    );
    expect(seen.size).toBeGreaterThan(5);
  });

  test("asks a word once, while there is another to ask", () => {
    const twice = [
      item("r", "reading", "w"),
      item("p", "pinyin", "w"),
      item("q", "pinyin", "x"),
      item("s", "reading", "y"),
    ];
    for (let seed = 1; seed < 30; seed++) {
      const chosen = chooseQuestions(
        twice,
        ["reading", "pinyin"],
        2,
        new Set(),
        dice(seed),
      );
      expect(
        new Set(chosen.map((c) => c.review.vocabWordId)).size,
        String(seed),
      ).toBe(2);
    }
    // With nothing else left it is asked twice, not left out.
    expect(
      chooseQuestions(twice, ["reading", "pinyin"], 20, new Set()),
    ).toHaveLength(4);
  });

  test("passes over a type that has no screen", () => {
    const blank = {
      ...item("w", "chars"),
      options: [],
    } as unknown as TestItem;
    expect(canAsk(blank)).toBe(false);
    // A character to draw has a screen, with neither options nor tiles.
    expect(canAsk({ ...blank, type: "write_char_pinyin" })).toBe(true);
    expect(chooseQuestions([blank], ["chars"], 5, new Set())).toEqual([]);
  });
});

describe("isRight", () => {
  const order = {
    prompt: { tiles: ["我", "很", "好", "很"].map((hanzi) => ({ hanzi })) },
    answer: {
      correctKey: null,
      correctOrder: ["我", "很", "很", "好"],
      otherOrders: [["很", "我", "很", "好"]],
    },
  } as unknown as TestItem;
  const choice = { answer: { correctKey: "B" } } as unknown as TestItem;

  test("an option is right by its letter, and not sure is missed", () => {
    expect(isRight(choice, "B")).toBe(true);
    expect(isRight(choice, "A")).toBe(false);
    expect(isRight(choice, null)).toBe(false);
  });

  test("an order is right by its words, or as another natural order", () => {
    expect(isRight(order, [0, 1, 3, 2])).toBe(true);
    expect(isRight(order, [0, 3, 1, 2])).toBe(true);
    expect(isRight(order, [1, 0, 3, 2])).toBe(true);
    expect(isRight(order, [0, 1, 2, 3])).toBe(false);
    expect(isRight(order, null)).toBe(false);
  });
});

// Every level's file, not only HSK 1 (docs/contracts/app.md).
test.each([1, 2, 3])(
  "HSK %i's questions can each be answered",
  async (level) => {
    const quiz = await quizOfLevel(level);
    for (const q of quiz?.items.filter(canAsk) ?? []) {
      const tiles = q.prompt.tiles;
      const answer = tiles
        ? (q.answer.correctOrder ?? []).map((word) =>
            tiles.findIndex((tile) => tile.hanzi === word),
          )
        : (q.answer.correctKey ?? q.answer.targetChar ?? null);
      // A character to draw has its strokes.
      if (q.type === "write_char_pinyin")
        await expect(load(q.answer.targetChar ?? "")).resolves.toBeDefined();
      expect(isRight(q, answer), q.itemId).toBe(true);
      if (q.stimulusId)
        expect(
          quiz?.stimuli.some((s) => s.stimulusId === q.stimulusId),
          q.itemId,
        ).toBe(true);
    }
  },
);

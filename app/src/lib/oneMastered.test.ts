// docs/srs.md, Which words a round takes: one mastered word at most while words
// that are not mastered can fill the round.

import { describe, expect, test } from "vitest";
import groups from "../../../data/content/characters/groups.json";
import {
  drawWords,
  gameWords,
  masteredOnes,
  oneMastered,
  type WordItem,
} from "./games";
import {
  bubblePool,
  bubbleRound,
  readBubbles,
  type Alikeness,
} from "./gamesBubbles";
import { pairBoards, type Alikes } from "./gamesPairs";
import { lookalikeChars } from "./gamesSounds";
import { rowsOfKinds, seeded } from "./testing";
import { NEW_TONES, toneRound, type ToneWord } from "./tones";
import { synonymGroups, wordsOfLevel } from "./words";

const masteredRows = (ids: readonly string[]) =>
  rowsOfKinds(new Map(ids.map((id) => [id, "mastered"])));

test("the first mastered item keeps its place and the others go last", () => {
  const order = ["a", "M", "b", "N", "c", "O"].map((id) => ({ id }));
  const mastered = new Set(["M", "N", "O"]);
  expect(oneMastered(order, mastered).map((w) => w.id)).toEqual([
    "a",
    "M",
    "b",
    "c",
    "N",
    "O",
  ]);
  expect(oneMastered(order, new Set())).toEqual(order);
});

test("a mastered word missed and due does not count as mastered", () => {
  const rows: WordItem[] = masteredRows(["w", "x"]).map((row) =>
    row.itemKey === "x"
      ? {
          ...row,
          missedDate: "2026-03-01",
          dueAt: "2026-03-01T00:00:00.000Z",
        }
      : row,
  );
  expect(masteredOnes(rows, new Date(2026, 2, 10))).toEqual(new Set(["w"]));
});

// HSK 1 with nine words of ten mastered, all but one in twenty, or all of them.
async function hsk1(share: "nine in ten" | "all but a few" | "all") {
  const words = gameWords(await wordsOfLevel(1), 1);
  const ids = words
    .filter(
      (_, i) =>
        share === "all" || i % (share === "nine in ten" ? 10 : 20) !== 0,
    )
    .map((w) => w.id);
  const chars = lookalikeChars(groups.lookalikes);
  return {
    words,
    items: masteredRows(ids),
    mastered: new Set(ids),
    alikes: { synonyms: await synonymGroups(), chars } satisfies Alikes,
    alikeness: { chars, pitched: new Set<string>() } satisfies Alikeness,
  };
}

// A round of ten, none twice, with no more mastered words than `most`.
function full(
  taken: readonly string[],
  mastered: ReadonlySet<string>,
  most: number,
) {
  expect(new Set(taken).size).toBe(10);
  const held = taken.filter((id) => mastered.has(id));
  expect(held.length).toBeLessThanOrEqual(most);
}

describe.each([1, 2, 3] as const)("at step %i", (step) => {
  test.each([
    ["nine in ten", 1],
    ["all", 10],
  ] as const)(
    "Pairs, with %s mastered: ten words, %i mastered",
    async (share, most) => {
      const { words, items, mastered, alikes } = await hsk1(share);
      const random = seeded(step);
      for (let round = 0; round < 100; round++) {
        const order = drawWords(words, {
          level: 1,
          items,
          missed: new Set(),
          random,
        });
        const taken = pairBoards(order, step, alikes, random, mastered).flatMap(
          (board) => board.words.map((w) => w.id),
        );
        full(taken, mastered, most);
      }
    },
    60_000,
  );

  test.each([
    ["nine in ten", 1],
    // Step 2 looks first for words with one alike: not among the mastered.
    ["all but a few", 1],
    ["all", 10],
  ] as const)(
    "Bubbles, with %s mastered: ten words, %i mastered",
    async (share, most) => {
      const { words, items, mastered, alikeness } = await hsk1(share);
      const memory = readBubbles({
        bubbles: { levels: { 1: { step, good: 0 } }, seen: {}, still: false },
      });
      const random = seeded(step);
      for (let round = 0; round < 40; round++) {
        const taken = bubbleRound(bubblePool(words), {
          level: 1,
          memory,
          items,
          missed: new Set(),
          alikeness,
          random,
        }).map((asked) => asked.target.id);
        full(taken, mastered, most);
      }
    },
    60_000,
  );

  test("Tones, with nine in ten mastered: one mastered word at most", () => {
    const ids = Array.from({ length: 200 }, (_, i) => `w${String(i)}`);
    const words: ToneWord[] = ids.map((id, i) => ({
      id,
      level: 1,
      rank: i,
      word: id,
      pinyin: id,
      gloss: id,
      audio: `${id}.mp4`,
      tones: step === 3 ? [1, 2] : [1],
      note: null,
    }));
    const mastered = ids.filter((_, i) => i % 10 !== 0);
    // One of them was missed here last time: it counts as missed.
    const missed = mastered[0] as string;
    const memory = {
      ...NEW_TONES,
      step,
      seen: { [missed]: { missed: true } },
    };
    const random = seeded(step);
    let both = 0;
    for (let round = 0; round < 300; round++) {
      const taken = toneRound(words, {
        level: 1,
        memory,
        items: masteredRows(mastered),
        random,
      }).map((w) => w.id);
      expect(new Set(taken).size).toBe(10);
      const others = taken.filter(
        (id) => id !== missed && mastered.includes(id),
      );
      expect(others.length).toBeLessThanOrEqual(1);
      if (others.length === 1 && taken.includes(missed)) both++;
    }
    expect(both).toBeGreaterThan(0);
  });
});

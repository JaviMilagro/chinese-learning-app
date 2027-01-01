// The Tones game (docs/vocabulary.md 5.7).

import { expect, test } from "vitest";
import { NO_PAIRS } from "./games";
import {
  answered,
  clipsOf,
  NEW_TONES,
  nextLine,
  ordinalOf,
  pairsMissed,
  partnerOf,
  readTones,
  roundDone,
  toneRound,
  toneWords,
  withTones,
  type ToneMemory,
  type ToneWord,
} from "./tones";
import { against, inTurn, rowsOfKinds, seeded, weighed } from "./testing";
import type { Card } from "./words";

const word = (
  id: string,
  pinyin: string,
  tones: number[],
  rank = 1,
  level = 1,
): ToneWord => ({
  id,
  level,
  rank,
  word: id,
  pinyin,
  gloss: id,
  audio: `${id}.mp4`,
  tones,
  note: null,
});
const buy = word("买", "mǎi", [3]);
const sell = word("卖", "mài", [4], 9);
const sellLater = word("迈", "Mài", [4], 20);
const tree = word("树", "shù", [4]);
const two = word("学习", "xuéxí", [2, 2]);
const pool = [buy, sellLater, sell, tree, two];

const memory = (more: Partial<ToneMemory>) => ({ ...NEW_TONES, ...more });
const round = (more: Partial<ToneMemory>, from: ToneWord[] = pool) =>
  toneRound(from, { level: 1, memory: memory(more), items: [] })
    .map((w) => w.id)
    .sort();

test("the pool is the list's words that have a card, a recording and a level", () => {
  const card = (id: string, level: number, audio: string | null = "a.mp4") =>
    ({
      id,
      level,
      rank: 1,
      word: id,
      pinyin: id,
      gloss: id,
      audio: { word: audio },
    }) as unknown as Card;
  const entry = (wordId: string, tones = [1]) => ({
    wordId,
    tones,
    note: null,
  });
  const found = toneWords(
    [entry("a"), entry("b"), entry("c"), entry("none"), entry("d", [1, 1, 1])],
    [card("a", 1), card("b", 3), card("c", 1, null), card("d", 1)],
    2,
  );
  expect(found.map((w) => w.id)).toEqual(["a"]);
  expect(found[0]?.audio).toBe("a.mp4");
});

test("a partner has the same sound in the tone picked: the first introduced", () => {
  expect(partnerOf(buy, 4, pool)).toBe(sell);
  expect(partnerOf(buy, 3, pool)).toBeUndefined();
  expect(partnerOf(buy, 2, pool)).toBeUndefined();
  // Two syllables have none.
  expect(partnerOf(two, 4, pool)).toBeUndefined();
});

test("a round may play its words and their partners", () => {
  expect(clipsOf([buy, two], pool)).toEqual(["买.mp4", "卖.mp4", "学习.mp4"]);
});

test("step 1 is one syllable, step 3 two", () => {
  expect(round({})).toEqual(["买", "卖", "树", "迈"]);
  expect(round({ step: 3 })).toEqual(["学习"]);
});

test("step 2 is the words of the tones mixed up", () => {
  // The pair 1 and 3.
  expect(round({ step: 2, pairs: [0, 2, 0, 0, 0, 0] })).toEqual(["买"]);
  // With none that counts, all of one syllable.
  expect(round({ step: 2 })).toHaveLength(4);
});

test("a step with no word to play takes any there is", () => {
  expect(round({ step: 3 }, [buy, tree])).toEqual(["买", "树"]);
});

test("each syllable picked wrong counts for its pair", () => {
  expect(pairsMissed([2, 4], [2, 1])).toEqual([2]);
  expect(pairsMissed([2, 4], [2])).toEqual([]);
});

test("the first answer is remembered, and whether it was missed", () => {
  const after = answered(NEW_TONES, buy, [4]);
  expect(after.seen).toEqual({ 买: { missed: true } });
  expect(after.pairs).toEqual([0, 0, 0, 0, 0, 1]);
  expect(answered(after, buy, [3]).seen.买).toEqual({ missed: false });
});

test("the end of a round moves the step and fades the pairs not missed", () => {
  const from = memory({ pairs: [3, 0, 0, 0, 0, 0] });
  const after = roundDone(from, 0, new Set());
  expect(after).toMatchObject({ step: 2, pairs: [2, 0, 0, 0, 0, 0] });
});

test("the end line names what comes", () => {
  expect(nextLine(memory({}))).toBe("Next round: one syllable");
  expect(nextLine(memory({ step: 2 }))).toBe("Next round: one syllable");
  expect(nextLine(memory({ step: 3 }))).toBe("Next round: two syllables");
  expect(nextLine(memory({ step: 2, pairs: [0, 0, 0, 0, 0, 2] }))).toBe(
    "Next round: 3rd or 4th tone",
  );
  expect(nextLine(memory({ step: 2, pairs: [2, 0, 0, 0, 0, 2] }))).toBe(
    "Next round: 1st, 2nd, 3rd or 4th tone",
  );
  expect(ordinalOf(9)).toBe("");
});

test("its part of what the device keeps leaves the rest alone", () => {
  expect(readTones(null)).toBe(NEW_TONES);
  expect(readTones({})).toEqual({ step: 1, pairs: NO_PAIRS, seen: {} });
  const kept = withTones((m) => ({ ...m, step: 3 }))({ other: 1 });
  expect(kept).toMatchObject({ other: 1, tones: { step: 3 } });
  expect(readTones(kept).step).toBe(3);
});

// docs/vocabulary.md 5.7: which of the step's words a round takes.
const KINDS = [
  "new",
  "missed",
  "right",
  "mastered",
  "mastered, missed",
  "lower",
] as const;
const many = Array.from({ length: 600 }, (_, i) => `w${String(i)}`);
const kinds = inTurn(many, KINDS);
const words = many.map((id) =>
  word(id, id, [1], 1, kinds.get(id) === "lower" ? 1 : 2),
);
const seen = Object.fromEntries(
  many.flatMap((id) => {
    const kind = kinds.get(id);
    if (kind === "right") return [[id, { missed: false }]];
    return kind?.includes("missed") ? [[id, { missed: true }]] : [];
  }),
);
const mastered = rowsOfKinds(
  new Map(
    many
      .filter((id) => kinds.get(id)?.startsWith("mastered"))
      .map((id) => [id, "mastered"]),
  ),
);

test("the words of a round come by their weight", () => {
  const share = against(2_000, kinds, (random) =>
    toneRound(words, {
      level: 2,
      memory: memory({ seen }),
      items: mastered,
      random,
    }).map((w) => w.id),
  );
  weighed(share, {
    missed: 3,
    right: 0.25,
    mastered: 0.05,
    "mastered, missed": 3,
    lower: 0.25,
  });
});

test("with every word mastered, a round is still ten words, none twice", () => {
  const items = rowsOfKinds(new Map(many.map((id) => [id, "mastered"])));
  const random = seeded(4);
  for (let i = 0; i < 20; i++) {
    const taken = toneRound(words, {
      level: 2,
      memory: NEW_TONES,
      items,
      random,
    });
    expect(new Set(taken.map((w) => w.id)).size).toBe(10);
  }
});

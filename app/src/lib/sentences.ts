// The game Build the sentence (docs/vocabulary.md 5.7): its sentences, its
// rounds, what is shown of an answer and what it remembers.

import type {
  GameSentence as Sentence,
  SentenceRule as Rule,
} from "./content-types";
import {
  drawnRound,
  levelWeight,
  WEIGHT,
  gameMemory,
  nextSentenceStep,
  sentenceRoundSize,
  sentenceStep,
  type History,
  type SentenceState,
} from "./games";
import { shuffled } from "./shuffle";

type Tile = Sentence["tiles"][number];

// What the device keeps of this game: where each level is, and what was seen.
export interface BuildMemory {
  levels: Readonly<Record<number, SentenceState>>;
  seen: History;
}

export const NEW_BUILD: BuildMemory = { levels: {}, seen: {} };

export const { read: readBuild, write: withBuild } = gameMemory(
  "build",
  NEW_BUILD,
);

export const stepOf = (memory: BuildMemory, level: number) =>
  sentenceStep(level, memory.levels[level]?.step);

// The sentences of the learner's step. Where there are too few of them for a
// round, the nearest steps fill it, the shorter first.
export function sentenceRound(
  sentences: readonly Sentence[],
  {
    level,
    memory,
    random,
  }: {
    level: number;
    memory: BuildMemory;
    random?: () => number;
  },
): Sentence[] {
  const step = stepOf(memory, level);
  const size = sentenceRoundSize(step);
  const away = (s: Sentence) =>
    Math.abs(s.step - step) * 2 + (s.step > step ? 1 : 0);
  const pool = sentences.filter((s) => s.level <= level);
  // Order is what the game trains: its words' mastery does not matter.
  const weight = (s: Sentence) => {
    const seen = memory.seen[s.id];
    const shown = seen?.missed
      ? WEIGHT.missed
      : seen
        ? WEIGHT.mastered
        : WEIGHT.other;
    return shown * levelWeight(s, level);
  };
  const taken: Sentence[] = [];
  for (const distance of [...new Set(pool.map(away))].sort((a, b) => a - b)) {
    if (taken.length >= size) break;
    taken.push(
      ...drawnRound(
        pool.filter((s) => away(s) === distance),
        size - taken.length,
        weight,
        random,
      ),
    );
  }
  return taken;
}

// The tiles as they are offered: never already in an order that counts, if one
// of the tries finds another.
export function dealt(
  sentence: Sentence,
  random: () => number = Math.random,
): number[] {
  const all = sentence.tiles.map((_, i) => i);
  let order = shuffled(all, random);
  const counts = () => isRight(sentence, order) || isSpoken(sentence, order);
  for (let i = 0; i < 20 && counts(); i++) order = shuffled(all, random);
  return order;
}

const textOf = (sentence: Sentence, order: readonly number[]) =>
  order.map((i) => (sentence.tiles[i] as Tile).hanzi);

// Orders compare the tiles' text.
const sameAs = (sentence: Sentence, order: readonly number[]) => {
  const said = JSON.stringify(textOf(sentence, order));
  return (other: readonly number[]) =>
    JSON.stringify(textOf(sentence, other)) === said;
};

export const isRight = (sentence: Sentence, order: readonly number[]) =>
  sentence.orders.some(sameAs(sentence, order));

// An order people say though it is not the usual one: it is not a miss.
export const isSpoken = (sentence: Sentence, order: readonly number[]) =>
  !isRight(sentence, order) && sentence.spoken.some(sameAs(sentence, order));

export const lineOf = (sentence: Sentence, order: readonly number[]) =>
  textOf(sentence, order).join("");

// The tiles of an order by their clause, the clause said first first. Where the
// order mixes the clauses (one comes back after another began), blocks would
// read as another sentence: it is one block then, as said, without a name.
export function blocksOf(sentence: Sentence, order: readonly number[]) {
  const tiles = order.map((i) => sentence.tiles[i] as Tile);
  const clauses = clausesOf(tiles);
  const turns = tiles.filter((t, i) => t.clause !== tiles[i - 1]?.clause);
  if (turns.length > clauses.length)
    return [{ clause: (tiles[0] as Tile).clause, label: null, tiles }];
  return clauses.map((clause) => ({
    clause,
    label: sentence.clauses[clause]?.label ?? null,
    tiles: tiles.filter((tile) => tile.clause === clause),
  }));
}

const clausesOf = (tiles: readonly Tile[]) => [
  ...new Set(tiles.map((tile) => tile.clause)),
];

// One line for each clause, in the order shown, none twice.
export function whyLines(
  sentence: Sentence,
  order: readonly number[],
  rules: readonly Rule[],
): string[] {
  const said = order.map((i) => sentence.tiles[i] as Tile);
  const lines = clausesOf(said).flatMap((clause) => {
    const id = sentence.clauses[clause]?.ruleId;
    const line = rules.find((rule) => rule.id === id)?.line;
    return line ? [line] : [];
  });
  return [...new Set(lines)];
}

// The most rows that tiles of these widths can wrap to, in whatever order they
// stand: what the box for the answer keeps room for, so that it never grows.
export function mostRows(
  widths: readonly number[],
  room: number,
  gap: number,
): number {
  // For each set of tiles, its worst order: the most rows, and then the fullest
  // last row. No other order of the set can wrap to more later on.
  const worst: (readonly [rows: number, used: number])[] = [[1, 0]];
  for (let set = 1; set < 1 << widths.length; set++) {
    let most: readonly [number, number] = [1, 0];
    widths.forEach((width, i) => {
      if (!(set & (1 << i))) return;
      const [rows, used] = worst[set ^ (1 << i)] as [number, number];
      // A hundredth for what the browser rounds.
      const next: readonly [number, number] = !used
        ? [rows, width]
        : used + gap + width <= room + 0.01
          ? [rows, used + gap + width]
          : [rows + 1, width];
      if (next[0] > most[0] || (next[0] === most[0] && next[1] > most[1]))
        most = next;
    });
    worst[set] = most;
  }
  const [rows] = worst.at(-1) as (typeof worst)[number];
  return rows;
}

// The line under a right answer: the recorded order where the learner's is
// another, or else one other right order, if there is one.
export function otherOrder(
  sentence: Sentence,
  order: readonly number[],
): string | undefined {
  const same = sameAs(sentence, order);
  const [main] = sentence.orders;
  if (main && sentence.audio && !same(main))
    return `Recorded as: ${lineOf(sentence, main)}`;
  const other = sentence.orders.find((o) => !same(o));
  return other && `Also right: ${lineOf(sentence, other)}`;
}

// The word on a sentence's stamp: its card's, or else its verb.
export function stampOf(
  sentence: Sentence,
  words: ReadonlyMap<string, string>,
): string {
  const word = sentence.wordId && words.get(sentence.wordId);
  if (word) return word;
  const verb = sentence.tiles.find((tile) =>
    ["Does", "Goes", "Happens", "Is"].includes(tile.role),
  );
  const first = sentence.tiles[0] as Tile;
  return (verb ?? first).hanzi;
}

// The first answer to a sentence. The retry at the end of a round is not kept.
export const built = (
  memory: BuildMemory,
  id: string,
  missed: boolean,
): BuildMemory => ({
  ...memory,
  seen: { ...memory.seen, [id]: { missed } },
});

export const buildDone = (
  memory: BuildMemory,
  level: number,
  right: number,
  total: number,
): BuildMemory => ({
  ...memory,
  levels: {
    ...memory.levels,
    [level]: nextSentenceStep(level, memory.levels[level], right, total),
  },
});

// What the end of a round says of the next one.
export function buildLine(before: number, after: number): string {
  if (after > before) return "Next round: longer sentences";
  if (after < before) return "Next round: shorter sentences";
  return "Next round: a new mix";
}

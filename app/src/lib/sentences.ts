// The game Build the sentence (docs/vocabulary.md 5.7): its sentences, its
// rounds, what is shown of an answer and what it remembers.

import {
  chooseRound,
  nextSentenceStep,
  sentenceRoundSize,
  sentenceStep,
  type History,
  type SentenceState,
} from "./games";
import { shuffled } from "./shuffle";

export interface Tile {
  hanzi: string;
  pinyin: string;
  // The plain label over the tile in the pattern.
  role: string;
  clause: number;
}

// One entry of data/content/games/sentences/hsk1.json to hsk3.json.
export interface Sentence {
  id: string;
  level: number;
  step: number;
  wordId: string | null;
  english: string;
  tiles: readonly Tile[];
  // Every right order, as tile indexes, the recorded or main one first.
  orders: readonly (readonly number[])[];
  clauses: readonly { label: string | null; ruleId: string }[];
  audio: string | null;
}

// One entry of rules.json: a line that says why.
export interface Rule {
  id: string;
  line: string;
}

// What the device keeps of this game: where each level is, and what was seen.
export interface BuildMemory {
  levels: Readonly<Record<number, SentenceState>>;
  seen: History;
}

export const NEW_BUILD: BuildMemory = { levels: {}, seen: {} };

// This game's part of what the device keeps for all of them.
export const readBuild = (kept: unknown): BuildMemory =>
  (kept as { build?: BuildMemory } | null | undefined)?.build ?? NEW_BUILD;

export const withBuild =
  (change: (memory: BuildMemory) => BuildMemory) => (kept: unknown) => ({
    ...(kept as object | null | undefined),
    build: change(readBuild(kept)),
  });

export const stepOf = (memory: BuildMemory, level: number) =>
  sentenceStep(level, memory.levels[level]?.step);

// The sentences of the learner's step. Where there are too few of them for a
// round, the nearest steps fill it, the shorter first.
export function sentenceRound(
  sentences: readonly Sentence[],
  {
    level,
    memory,
    started,
    random,
  }: {
    level: number;
    memory: BuildMemory;
    // The ids of the words that are started or due.
    started: ReadonlySet<string>;
    random?: () => number;
  },
): Sentence[] {
  const step = stepOf(memory, level);
  const size = sentenceRoundSize(step);
  const away = (s: Sentence) =>
    Math.abs(s.step - step) * 2 + (s.step > step ? 1 : 0);
  const pool = sentences.filter((s) => s.level <= level);
  const taken: Sentence[] = [];
  for (const distance of [...new Set(pool.map(away))].sort((a, b) => a - b)) {
    if (taken.length >= size) break;
    taken.push(
      ...chooseRound(
        pool.filter((s) => away(s) === distance),
        {
          level,
          size: size - taken.length,
          history: memory.seen,
          started: (s) => s.wordId !== null && started.has(s.wordId),
          random,
        },
      ),
    );
  }
  return taken;
}

// The tiles as they are offered: never already in a right order, if one of the
// tries finds another.
export function dealt(
  sentence: Sentence,
  random: () => number = Math.random,
): number[] {
  const all = sentence.tiles.map((_, i) => i);
  let order = shuffled(all, random);
  for (let i = 0; i < 20 && isRight(sentence, order); i++)
    order = shuffled(all, random);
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

export const lineOf = (sentence: Sentence, order: readonly number[]) =>
  textOf(sentence, order).join("");

// The tiles of an order by their clause, the clause said first first.
export function blocksOf(sentence: Sentence, order: readonly number[]) {
  const tiles = order.map((i) => sentence.tiles[i] as Tile);
  return [...new Set(tiles.map((tile) => tile.clause))].map((clause) => ({
    clause,
    label: sentence.clauses[clause]?.label ?? null,
    tiles: tiles.filter((tile) => tile.clause === clause),
  }));
}

// One line for each clause, in the order shown, none twice.
export function whyLines(
  sentence: Sentence,
  order: readonly number[],
  rules: readonly Rule[],
): string[] {
  const lines = blocksOf(sentence, order).flatMap(({ clause }) => {
    const id = sentence.clauses[clause]?.ruleId;
    const line = rules.find((rule) => rule.id === id)?.line;
    return line ? [line] : [];
  });
  return [...new Set(lines)];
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
  at: number,
): BuildMemory => ({
  ...memory,
  seen: { ...memory.seen, [id]: { at, missed } },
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
  return "Next round: new sentences";
}

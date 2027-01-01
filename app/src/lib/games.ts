// What the Vocabulary games share: which items a round takes, the round itself,
// the steps of difficulty and the pairs of tones a learner mixes up.

import { shuffled } from "./shuffle";
import { isMastered, localDate, rightDays, type SrsState } from "./srs";

// What is remembered of an item that was played: when, and whether its first
// answer was wrong.
interface Seen {
  at: number;
  missed: boolean;
}

export type History = Readonly<Record<string, Seen>>;

export const ROUND = 10;

// The items by rank, the lowest first, equals in any order.
function ordered<T>(
  items: readonly T[],
  rank: (item: T) => readonly [number, number, number],
  random: () => number,
): T[] {
  return shuffled(items, random).sort((a, b) => {
    const [x, y] = [rank(a), rank(b)];
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  });
}

// First what has not been seen, then what was missed, then what was seen
// longest ago; among equals the learner's own level first, and among those not
// seen the ones whose word is started or due.
export function chooseRound<T extends { id: string; level: number }>(
  pool: readonly T[],
  {
    level,
    size,
    history,
    started,
    random = Math.random,
  }: {
    level: number;
    size: number;
    history: History;
    started: (item: T) => boolean;
    random?: () => number;
  },
): T[] {
  const rank = (item: T) => {
    const seen = history[item.id];
    const tier = !seen ? 0 : seen.missed ? 1 : 2;
    const own = item.level === level ? 0 : 1;
    return [tier, own, seen ? seen.at : started(item) ? 0 : 1] as const;
  };
  return shuffled(ordered(pool, rank, random).slice(0, size), random);
}

// The words the games play at a level: the cards of it and below, one for each
// written word and pinyin, the first introduced level's.
export function gameWords<
  T extends { word: string; pinyin: string; level: number },
>(cards: readonly T[], level: number): T[] {
  const once = new Map<string, T>();
  for (const card of [...cards].sort((a, b) => a.level - b.level)) {
    const key = `${card.word}|${card.pinyin}`;
    if (card.level <= level && !once.has(key)) once.set(key, card);
  }
  return [...once.values()];
}

// What is known of the rows of one word: a later sense is the same word.
interface WordState {
  started: boolean;
  mastered: boolean;
  missed: boolean;
  days: readonly string[];
  // When it was last answered right or reviewed, as far as its rows say.
  at: number;
}

export type WordItem = SrsState & { itemKey: string };

function wordStates(items: readonly WordItem[]) {
  const states = new Map<string, WordState>();
  for (const item of items) {
    const days = rightDays(item);
    for (const key of new Set([item.itemKey, wordKey(item.itemKey)])) {
      const had = states.get(key);
      states.set(key, {
        started: had?.started === true || item.startedAt !== null,
        mastered: had?.mastered === true || isMastered(item),
        missed: had?.missed === true || !!item.missedDate,
        days: had && had.days.length > days.length ? had.days : days,
        at: Math.max(
          had?.at ?? 0,
          Date.parse(days.at(-1) ?? "") || 0,
          Date.parse(item.lastReviewedAt ?? "") || 0,
        ),
      });
    }
  }
  return states;
}

// docs/srs.md, Which words a round takes: the words of Bubbles, Pairs and the
// Word quiz, the first to be played first. Words with 1 or 2 right days, the
// last one before today (2 before 1, then the longest waiting); started ones
// with none, the missed first; those the game has not shown, the learner's
// level first; then those already right today and the mastered, the longest
// ago first.
export function rankWords<T extends { id: string; level: number }>(
  words: readonly T[],
  {
    level,
    history,
    items,
    now = new Date(),
    random = Math.random,
  }: {
    level: number;
    history: History;
    // The learner's rows of words.
    items: readonly WordItem[];
    now?: Date;
    random?: () => number;
  },
): T[] {
  const states = wordStates(items);
  const today = localDate(now);
  const rank = (word: T) => {
    const state = states.get(word.id);
    const seen = history[word.id];
    const last = state?.days.at(-1);
    // Longest ago first: by what the game remembers, or else by the rows.
    const later = [3, 0, seen?.at ?? state?.at ?? 0] as const;
    if (state?.mastered) return later;
    if (state && last !== undefined)
      return last < today
        ? ([0, -state.days.length, Date.parse(last)] as const)
        : later;
    if (state?.started) return [1, state.missed ? 0 : 1, 0] as const;
    if (!seen) return [2, word.level === level ? 0 : 1, 0] as const;
    return later;
  };
  return ordered(words, rank, random);
}

// The parts of speech of a card.
export const parts = (card: { pos: string }) => card.pos.split(" / ");

const singular = (word: string) =>
  word
    .replace(/ies$/, "y")
    .replace(/(ch|sh|ss|x)es$/, "$1")
    .replace(/([^s])s$/, "$1");

// What a card can be answered with: its gloss and each of its meanings, split
// at commas and semicolons, without what is in brackets, "to", "a" or "the",
// and singular and plural alike. Two cards that share one mean the same (the
// Word quiz and Pairs).
export const senses = (card: { gloss: string; meanings: readonly string[] }) =>
  [card.gloss, ...card.meanings]
    .join(";")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .split(/[;,]/)
    .map((sense) =>
      (sense.match(/[a-z0-9']+/g) ?? [])
        .filter((word) => !["to", "a", "an", "the"].includes(word))
        .map(singular)
        .join(" "),
    )
    .filter(Boolean);

// The line a round of Bubbles or Pairs ends with: what the next one brings.
export function roundLine(
  before: number,
  after: number,
  // What a step up makes closer.
  closer: "sounds" | "words",
  // Whether a word the game has not shown is left.
  unseen: boolean,
): string {
  if (after > before) return `Next round: closer ${closer}`;
  if (after < before) return "Next round: easier words";
  return unseen
    ? "Next round: new words"
    : "Next round: words from a while back";
}

// The item at `turn`, counted from 0: the round's own, then those missed, once
// each. The count stays at the round's size through them.
export function turnOf<T>(
  items: readonly T[],
  missed: readonly T[],
  turn: number,
) {
  const again = turn >= items.length;
  return {
    item: again ? missed[turn - items.length] : items[turn],
    again,
    count: Math.min(turn + 1, items.length),
  };
}

// Tones: 1 one syllable, 2 the pairs mixed up, 3 two syllables.
export type ToneStep = 1 | 2 | 3;

// A round with at most this many first misses goes up, one with this many or
// more goes back.
const FEW = 2;
const MANY = 6;

export function nextToneStep(
  step: ToneStep,
  misses: number,
  hasPair: boolean,
): ToneStep {
  if (step === 1) return misses <= FEW ? (hasPair ? 2 : 3) : 1;
  if (step === 2) return misses <= FEW ? 3 : misses >= MANY ? 1 : 2;
  return misses >= MANY ? (hasPair ? 2 : 1) : 3;
}

// Build the sentence: the lowest and highest step of each level.
const SENTENCE_STEPS: Readonly<Record<number, readonly [number, number]>> = {
  1: [1, 3],
  2: [2, 5],
  3: [3, 6],
};

// A round of longer sentences has fewer, to stay near three minutes.
export const sentenceRoundSize = (step: number) =>
  [ROUND, ROUND, ROUND, 8, 6, 5][step - 1] ?? ROUND;

// The step a level plays at: its lowest to begin with.
export function sentenceStep(level: number, step?: number): number {
  const [low, high] = SENTENCE_STEPS[level] ?? [1, 1];
  return Math.min(high, Math.max(low, step ?? low));
}

export interface SentenceState {
  step: number;
  // Good rounds in a row at this step.
  good: number;
}

// The shares of a round right at the first try, in tenths: a round with this
// much or more is a good one, and one with this much or less a bad one.
const GOOD = 8;
const BAD = 4;
// How many good rounds in a row move a step up.
const IN_A_ROW = 2;

// A level starts at its lowest step.
export function nextSentenceStep(
  level: number,
  state: SentenceState | undefined,
  right: number,
  total: number,
): SentenceState {
  const [low, high] = SENTENCE_STEPS[level] ?? [1, 1];
  const step = sentenceStep(level, state?.step);
  return nextStep([low, high], { step, good: state?.good ?? 0 }, right, total);
}

// Up after two good rounds in a row, down after one bad one, between the lowest
// and the highest step.
export function nextStep(
  [low, high]: readonly [number, number],
  { step, good }: SentenceState,
  right: number,
  total: number,
): SentenceState {
  if (right * 10 <= total * BAD)
    return { step: Math.max(low, step - 1), good: 0 };
  if (right * 10 < total * GOOD) return { step, good: 0 };
  return good + 1 >= IN_A_ROW && step < high
    ? { step: step + 1, good: 0 }
    : { step, good: good + 1 };
}
const PAIRS = [
  [1, 2],
  [1, 3],
  [1, 4],
  [2, 3],
  [2, 4],
  [3, 4],
] as const;

// How much each pair is mixed up, in the order of PAIRS, from 0 to 6.
export type Pairs = readonly number[];
export const NO_PAIRS: Pairs = PAIRS.map(() => 0);
const MOST = 6;
// A pair counts from its second miss.
const COUNTS = 2;

export const pairIndex = (a: number, b: number) =>
  PAIRS.findIndex(([x, y]) => (x === a && y === b) || (x === b && y === a));

export const missedPair = (pairs: Pairs, index: number): Pairs =>
  pairs.map((n, i) => (i === index ? Math.min(MOST, n + 1) : n));

// After a round, a pair with no miss in it drops by 1.
export const decayedPairs = (
  pairs: Pairs,
  missed: ReadonlySet<number>,
): Pairs => pairs.map((n, i) => (missed.has(i) ? n : Math.max(0, n - 1)));

// The tones of the pair mixed up most, and of the second if it counts too, in
// order. Empty when no pair does.
export function pairTones(pairs: Pairs): number[] {
  const worst = PAIRS.map((pair, i) => ({ pair, n: pairs[i] as number }))
    .filter(({ n }) => n >= COUNTS)
    .sort((a, b) => b.n - a.n)
    .slice(0, 2);
  return [...new Set(worst.flatMap(({ pair }) => pair))].sort();
}

// A word and a later sense of it (`过去|guòqù@3`) are the same word to a game.
const wordKey = (id: string) => id.replace(/@\d+$/, "");

// The keys of the words that are started: among those not seen, a game takes
// theirs first. A word that is due has been started.
export const startedKeys = (
  items: readonly { itemKey: string; startedAt: string | null }[],
): ReadonlySet<string> =>
  new Set(
    items
      .filter((item) => item.startedAt !== null)
      .flatMap(({ itemKey }) => [itemKey, wordKey(itemKey)]),
  );

// One game's part of what the device keeps for all of them: read, and changed
// with the others' left as they are.
export function gameMemory<T>(game: string, fresh: T) {
  const read = (kept: unknown): T =>
    (kept as Partial<Record<string, T>> | null | undefined)?.[game] ?? fresh;
  const write = (change: (memory: T) => T) => (kept: unknown) => ({
    ...(kept as object | null | undefined),
    [game]: change(read(kept)),
  });
  return { read, write };
}

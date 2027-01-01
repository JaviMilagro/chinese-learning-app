// What the Vocabulary games share: the weighted draw of a round, the round itself,
// the steps of difficulty and the pairs of tones a learner mixes up.

import type { WordsMemory } from "./known";
import { shuffled } from "./shuffle";
import { isDue, isMastered, localDate, rightDays, type SrsState } from "./srs";
import { wordKey } from "./words";

// What is remembered of an item that was played: whether its first answer was
// wrong, and in Bubbles on which local date.
interface Seen {
  missed: boolean;
  on?: string;
}

export type History = Readonly<Record<string, Seen>>;

export const ROUND = 10;

// The whole list in a random order, in which each item comes next with a chance
// in proportion to its weight: the key random^(1/weight), highest first, taken
// as its logarithm so that a small weight does not run down to 0.
export function drawn<T>(
  items: readonly T[],
  weight: (item: T) => number,
  random: () => number = Math.random,
): T[] {
  return items
    .map((item) => ({ item, key: Math.log(random()) / weight(item) }))
    .sort((a, b) => b.key - a.key)
    .map(({ item }) => item);
}

// A round drawn by weight, in any order: the heavy ones are not asked first.
export const drawnRound = <T>(
  pool: readonly T[],
  size: number,
  weight: (item: T) => number,
  random: () => number = Math.random,
): T[] => shuffled(drawn(pool, weight, random).slice(0, size), random);

// docs/srs.md, Which words a round takes: how heavy each kind of item is.
export const WEIGHT = {
  missed: 3,
  other: 1,
  right: 0.25,
  mastered: 0.05,
} as const;

// An item of a level under the learner's weighs a quarter.
export const levelWeight = ({ level }: { level: number }, own: number) =>
  level < own ? 0.25 : 1;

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
  // It has a started row itself, not only through a later sense.
  own: boolean;
  mastered: boolean;
  // Mastered, then missed, and due for it.
  lapsed: boolean;
  // The dates of the last miss and of the last right day, "" with none.
  missedOn: string;
  rightOn: string;
}

export type WordItem = SrsState & { itemKey: string };

// Whether the row of a mastered word was missed since it was mastered or last
// reviewed, has not been right since, and is due. A miss leaves the word due on
// its date or before, and a review puts it a day or more later: this tells the
// two apart where both fell on one date.
const lapsedRow = (item: WordItem, now: Date) =>
  isMastered(item) &&
  !!item.missedDate &&
  rightDays(item).length === 0 &&
  isDue(item.dueAt, now) &&
  localDate(new Date(item.dueAt as string)) <= item.missedDate;

const later = (a: string, b: string) => (a > b ? a : b);

function wordStates(items: readonly WordItem[], now: Date) {
  const states = new Map<string, WordState>();
  for (const item of items) {
    const days = rightDays(item);
    for (const key of new Set([item.itemKey, wordKey(item.itemKey)])) {
      const had = states.get(key);
      states.set(key, {
        started: had?.started === true || item.startedAt !== null,
        own:
          had?.own === true ||
          (key === item.itemKey && item.startedAt !== null),
        mastered: had?.mastered === true || isMastered(item),
        lapsed: had?.lapsed === true || lapsedRow(item, now),
        missedOn: later(had?.missedOn ?? "", item.missedDate ?? ""),
        rightOn: later(had?.rightOn ?? "", days.at(-1) ?? ""),
      });
    }
  }
  return states;
}

// What the device remembers of words beside their rows.
export interface Remembered {
  // Missed in Bubbles or Pairs, and the new words missed in any of the three:
  // the only memory of a miss on a word with no row.
  missed: ReadonlySet<string>;
  // Answered right in Bubbles today, which does not always store a day.
  right: ReadonlySet<string>;
}

export function remembered(
  kept: unknown,
  words: WordsMemory | null | undefined,
  today: string,
): Remembered {
  const seen = (game: string) =>
    Object.entries(
      gameMemory<{ seen: History }>(game, { seen: {} }).read(kept).seen,
    );
  return {
    missed: new Set([
      ...[...seen("bubbles"), ...seen("pairs")].flatMap(([id, { missed }]) =>
        missed ? [id] : [],
      ),
      ...(words?.missed?.ids ?? []),
    ]),
    right: new Set(
      seen("bubbles").flatMap(([id, { missed, on }]) =>
        !missed && on === today ? [id] : [],
      ),
    ),
  };
}

// The words that count as mastered: a mastered word missed and due does not.
export function masteredOnes(
  items: readonly WordItem[],
  now: Date = new Date(),
): ReadonlySet<string> {
  return new Set(
    [...wordStates(items, now)].flatMap(([key, state]) =>
      state.mastered && !state.lapsed ? [key] : [],
    ),
  );
}

// docs/srs.md, Which words a round takes: of a drawn order, the first mastered
// item keeps its place and every other goes behind all that are not mastered.
export function oneMastered<T extends { id: string }>(
  order: readonly T[],
  mastered: ReadonlySet<string>,
): T[] {
  const first = order.findIndex(({ id }) => mastered.has(id));
  const waits = (item: T, at: number) => at !== first && mastered.has(item.id);
  return [
    ...order.filter((item, at) => !waits(item, at)),
    ...order.filter(waits),
  ];
}

// The first line that fits (docs/srs.md, Which words a round takes).
function wordWeight(
  state: WordState | undefined,
  missedOnDevice: boolean,
  rightOnDevice: boolean,
  today: string,
) {
  if (state?.mastered && !state.lapsed) return WEIGHT.mastered;
  const byRow =
    !!state?.started &&
    state.missedOn !== "" &&
    state.rightOn <= state.missedOn;
  if (byRow || (!state?.own && missedOnDevice)) return WEIGHT.missed;
  return rightOnDevice || state?.rightOn === today
    ? WEIGHT.right
    : WEIGHT.other;
}

// The words of Bubbles, Pairs and the Word quiz, drawn by weight: the whole
// pool, the first to be played first, with one mastered word before all that
// are not.
export function drawWords<T extends { id: string; level: number }>(
  words: readonly T[],
  {
    level,
    items,
    missed,
    right = new Set(),
    now = new Date(),
    random = Math.random,
  }: {
    level: number;
    // The learner's rows of words.
    items: readonly WordItem[];
    now?: Date;
    random?: () => number;
  } & Pick<Remembered, "missed"> &
    Partial<Pick<Remembered, "right">>,
): T[] {
  const states = wordStates(items, now);
  const today = localDate(now);
  const order = drawn(
    words,
    (word) =>
      wordWeight(
        states.get(word.id),
        missed.has(word.id),
        right.has(word.id),
        today,
      ) * levelWeight(word, level),
    random,
  );
  return oneMastered(order, masteredOnes(items, now));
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
): string {
  if (after > before) return `Next round: closer ${closer}`;
  if (after < before) return "Next round: easier words";
  return "Next round: a new mix";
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

// The keys of the words that are mastered.
export const masteredKeys = (items: readonly WordItem[]): ReadonlySet<string> =>
  new Set(
    items
      .filter(isMastered)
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

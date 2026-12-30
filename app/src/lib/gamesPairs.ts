// The game Pairs (docs/vocabulary.md 5.7): its boards of words and meanings,
// and what it remembers.

import {
  gameMemory,
  nextStep,
  senses,
  type History,
  type SentenceState as StepState,
} from "./games";
import { lookAlike } from "./gamesSounds";
import { shuffled } from "./shuffle";

// What is read of a word card.
export interface PairWord {
  id: string;
  level: number;
  word: string;
  pinyin: string;
  gloss: string;
  pos: string;
  meanings: readonly string[];
}

const ON_A_BOARD = 5;
// The missed words asked again are made up to this many.
const AGAIN_AT_LEAST = 3;
const PAIR_STEPS = [1, 3] as const;

export interface PairsMemory {
  levels: Readonly<Record<number, StepState>>;
  seen: History;
}

export const NEW_PAIRS: PairsMemory = { levels: {}, seen: {} };

export const { read: readPairs, write: withPairs } = gameMemory(
  "pairs",
  NEW_PAIRS,
);

export const pairsStep = (memory: PairsMemory, level: number) =>
  memory.levels[level]?.step ?? PAIR_STEPS[0];

// The first answer to a word.
export const pairAnswered = (
  memory: PairsMemory,
  id: string,
  missed: boolean,
  at: number,
): PairsMemory => ({
  ...memory,
  seen: { ...memory.seen, [id]: { at, missed } },
});

export const pairsDone = (
  memory: PairsMemory,
  level: number,
  right: number,
  total: number,
): PairsMemory => ({
  ...memory,
  levels: {
    ...memory.levels,
    [level]: nextStep(
      PAIR_STEPS,
      { step: pairsStep(memory, level), good: memory.levels[level]?.good ?? 0 },
      right,
      total,
    ),
  },
});

// What is told apart on a board.
export interface Alikes {
  // Groups of word ids that are never offered as each other's wrong option.
  synonyms: readonly (readonly string[])[];
  // The characters taken for each other.
  chars: ReadonlyMap<string, ReadonlySet<string>>;
}

// Two words whose tiles could be joined either way, or that would tell each
// other: never on one board.
function clash(a: PairWord, b: PairWord, { synonyms }: Alikes) {
  if (a.word.includes(b.word) || b.word.includes(a.word)) return true;
  if (synonyms.some((g) => g.includes(a.id) && g.includes(b.id))) return true;
  const own = new Set(senses(a));
  return (
    a.gloss.toLowerCase() === b.gloss.toLowerCase() ||
    senses(b).some((sense) => own.has(sense))
  );
}

const fits = (word: PairWord, board: readonly PairWord[], alikes: Alikes) =>
  board.every((other) => !clash(word, other, alikes));

const sharesChar = (a: PairWord, b: PairWord) =>
  Array.from(a.word).some((char) => b.word.includes(char));

// Two words to be told apart by eye.
const related = (a: PairWord, b: PairWord, { chars }: Alikes) =>
  sharesChar(a, b) || lookAlike(a, b, chars);

// The first couple in the ranked words: the earliest word that has one, with
// its earliest partner.
function couple(
  ranked: readonly PairWord[],
  alikes: Alikes,
  related: (a: PairWord, b: PairWord) => boolean,
): PairWord[] {
  for (const first of ranked) {
    const second = ranked.find(
      (other) =>
        other !== first &&
        related(first, other) &&
        !clash(first, other, alikes),
    );
    if (second) return [first, second];
  }
  return [];
}

// Five words for a board, the earliest ranked that the step lets stand
// together: at step 1 no two share a character or look alike, at step 2 one
// couple does, at step 3 as many look alike as there are.
function boardOf(
  ranked: readonly PairWord[],
  step: number,
  alikes: Alikes,
): PairWord[] {
  const looks = (a: PairWord, b: PairWord) => lookAlike(a, b, alikes.chars);
  // Steps 2 and 3 begin with two to be told apart.
  const board =
    step === 1
      ? []
      : couple(
          ranked,
          alikes,
          step === 2 ? (a, b) => related(a, b, alikes) : looks,
        );
  const add = (also: (word: PairWord) => boolean) => {
    const found = ranked.find(
      (word) =>
        !board.includes(word) && fits(word, board, alikes) && also(word),
    );
    if (found) board.push(found);
    return found !== undefined;
  };
  while (board.length < ON_A_BOARD) {
    const added =
      step === 3
        ? add((word) => board.some((other) => looks(word, other))) ||
          add(() => true)
        : add((word) => board.every((other) => !related(word, other, alikes)));
    if (!added) break;
  }
  return board;
}

export interface Board<T extends PairWord = PairWord> {
  words: readonly T[];
  // A word whose meaning alone is on the board, and pairs with nothing.
  spare: T | undefined;
}

const parts = (word: PairWord) => word.pos.split(" / ");

// A meaning of the same part of speech as one of the board's, of a word that is
// not on it and could not be joined to one that is.
function spareFor<T extends PairWord>(
  words: readonly T[],
  pool: readonly T[],
  alikes: Alikes,
  random: () => number,
): T | undefined {
  const own = new Set(words.flatMap(parts));
  return shuffled(pool, random).find(
    (word) =>
      !words.includes(word) &&
      parts(word).some((pos) => own.has(pos)) &&
      fits(word, words, alikes),
  );
}

// The two boards of a round: ten words from the head of the ranked ones.
export function pairBoards<T extends PairWord>(
  ranked: readonly T[],
  step: number,
  alikes: Alikes,
  random: () => number = Math.random,
): Board<T>[] {
  const first = boardOf(ranked, step, alikes) as T[];
  const second = boardOf(
    ranked.filter((word) => !first.includes(word)),
    step,
    alikes,
  ) as T[];
  const rest = ranked.filter(
    (word) => !first.includes(word) && !second.includes(word),
  );
  return [first, second]
    .filter((words) => words.length > 0)
    .map((words) => ({
      words,
      spare: spareFor(words, rest, alikes, random),
    }));
}

// The missed words once more, five at most, made up to three with words already
// joined. Those that could be taken for each other are not put together.
export function retryBoard<T extends PairWord>(
  missed: readonly T[],
  joined: readonly T[],
  pool: readonly T[],
  alikes: Alikes,
  random: () => number = Math.random,
): Board<T> {
  const words: T[] = [];
  const take = (from: readonly T[], upTo: number) => {
    for (const word of from)
      if (
        words.length < upTo &&
        !words.includes(word) &&
        fits(word, words, alikes)
      )
        words.push(word);
  };
  take(missed, ON_A_BOARD);
  take(shuffled(joined, random), AGAIN_AT_LEAST);
  const others = pool.filter(
    (word) => !missed.includes(word) && !joined.includes(word),
  );
  return { words, spare: spareFor(words, others, alikes, random) };
}

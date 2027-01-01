// The game Pairs (docs/vocabulary.md 5.7): its boards of words and meanings,
// and what it remembers.

import {
  gameMemory,
  nextStep,
  parts,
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
): PairsMemory => ({
  ...memory,
  seen: { ...memory.seen, [id]: { missed } },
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
// other (a word clashes with itself): never in one round.
function clash(a: PairWord, b: PairWord, { synonyms }: Alikes) {
  if (a.word.includes(b.word) || b.word.includes(a.word)) return true;
  if (synonyms.some((g) => g.includes(a.id) && g.includes(b.id))) return true;
  const own = new Set(senses(a));
  return senses(b).some((sense) => own.has(sense));
}

const fits = (word: PairWord, others: readonly PairWord[], alikes: Alikes) =>
  others.every((other) => !clash(word, other, alikes));

const sharesChar = (a: PairWord, b: PairWord) =>
  Array.from(a.word).some((char) => b.word.includes(char));

// Two words to be told apart by eye.
const related = (a: PairWord, b: PairWord, { chars }: Alikes) =>
  sharesChar(a, b) || lookAlike(a, b, chars);

// Five words for a board, taken as they come in the order. None shares a
// character with another or looks like it, but for the couples of the step: none
// at step 1, one at step 2 and two at step 3, where they look alike. A word
// taken may bring the first in the order that is alike to it, which is a draw by
// weight among all of them. `before` holds the words of the round's other board.
// A partner is never of a lower level than the word that brings it: both limits
// keep a few words from coming back round after round. A round takes a second
// mastered word only for a board the other words cannot fill, and brings none as
// a partner while they can.
function boardOf(
  ranked: readonly PairWord[],
  step: number,
  alikes: Alikes,
  before: readonly PairWord[],
  mastered: ReadonlySet<string>,
): PairWord[] {
  const like = (a: PairWord, b: PairWord) =>
    step === 3 ? lookAlike(a, b, alikes.chars) : related(a, b, alikes);
  const board: PairWord[] = [];
  let couples = step - 1;
  let capped = true;
  const joins = (word: PairWord) => {
    const round = [...before, ...board];
    const second =
      capped &&
      mastered.has(word.id) &&
      round.some((other) => mastered.has(other.id));
    return !second && fits(word, round, alikes);
  };
  const apart = (word: PairWord, from: readonly PairWord[]) =>
    from.every((other) => !related(word, other, alikes));
  const fill = () => {
    for (const word of ranked) {
      if (board.length === ON_A_BOARD) return;
      if (!joins(word) || !apart(word, board)) continue;
      const others = [...board];
      board.push(word);
      if (couples === 0 || board.length === ON_A_BOARD) continue;
      const partner = ranked.find(
        (other) =>
          !(capped && mastered.has(other.id)) &&
          other.level >= word.level &&
          like(word, other) &&
          joins(other) &&
          apart(other, others),
      );
      if (partner) {
        board.push(partner);
        couples--;
      }
    }
  };
  fill();
  capped = false;
  fill();
  return board;
}

export interface Board<T extends PairWord = PairWord> {
  words: readonly T[];
  // A word whose meaning alone is on the board, and pairs with nothing.
  spare: T | undefined;
}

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
      parts(word).some((pos) => own.has(pos)) && fits(word, words, alikes),
  );
}

// The two boards of a round: ten words from the head of the ranked ones.
export function pairBoards<T extends PairWord>(
  ranked: readonly T[],
  step: number,
  alikes: Alikes,
  random: () => number = Math.random,
  // The words that count as mastered (masteredOnes).
  mastered: ReadonlySet<string> = new Set(),
): Board<T>[] {
  const first = boardOf(ranked, step, alikes, [], mastered) as T[];
  const second = boardOf(
    ranked.filter((word) => !first.includes(word)),
    step,
    alikes,
    first,
    mastered,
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
      if (words.length < upTo && fits(word, words, alikes)) words.push(word);
  };
  take(missed, ON_A_BOARD);
  take(shuffled(joined, random), AGAIN_AT_LEAST);
  const others = pool.filter(
    (word) => !missed.includes(word) && !joined.includes(word),
  );
  return { words, spare: spareFor(words, others, alikes, random) };
}

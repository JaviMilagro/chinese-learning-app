// The game Bubbles (docs/vocabulary.md 5.7): a word sounds and is found among a
// few. Its rounds, the wrong words beside each, and what it remembers.

import {
  gameMemory,
  nextStep,
  rankWords,
  ROUND,
  type History,
  type SentenceState as StepState,
} from "./games";
import {
  lookAlike,
  sameSound,
  soundAlike,
  syllableCount,
  toneOnly,
} from "./gamesSounds";
import { shuffled } from "./shuffle";

// What is read of a word card.
export interface BubbleWord {
  id: string;
  level: number;
  word: string;
  pinyin: string;
  // Text recorded when the word alone would be read wrongly.
  say: string | null;
  audio: { readonly word: string | null };
}

export type BubbleStep = 1 | 2 | 3;
const BUBBLE_STEPS = [1, 3] as const;

// How many bubbles, how many of the wrong ones are to sound or look like the
// word, and the seconds they take to float up once it has sounded.
export const PLAN = {
  1: { bubbles: 3, alike: 0, seconds: 12 },
  2: { bubbles: 4, alike: 1, seconds: 10 },
  3: { bubbles: 4, alike: 3, seconds: 8 },
} as const;

export interface BubblesMemory {
  levels: Readonly<Record<number, StepState>>;
  seen: History;
  // The bubbles rest instead of floating.
  still: boolean;
}

const NEW_BUBBLES: BubblesMemory = {
  levels: {},
  seen: {},
  still: false,
};

export const { read: readBubbles, write: withBubbles } = gameMemory(
  "bubbles",
  NEW_BUBBLES,
);

export const bubbleStep = (memory: BubblesMemory, level: number) =>
  (memory.levels[level]?.step ?? BUBBLE_STEPS[0]) as BubbleStep;

// The first answer to a word.
export const bubbleAnswered = (
  memory: BubblesMemory,
  id: string,
  missed: boolean,
  at: number,
): BubblesMemory => ({
  ...memory,
  seen: { ...memory.seen, [id]: { at, missed } },
});

export const bubblesDone = (
  memory: BubblesMemory,
  level: number,
  right: number,
  total: number,
): BubblesMemory => ({
  ...memory,
  levels: {
    ...memory.levels,
    [level]: nextStep(
      BUBBLE_STEPS,
      {
        step: bubbleStep(memory, level),
        good: memory.levels[level]?.good ?? 0,
      },
      right,
      total,
    ),
  },
});

export interface Alikeness {
  // The characters taken for each other.
  chars: ReadonlyMap<string, ReadonlySet<string>>;
  // The words whose recording passed the check of its pitch: two that differ
  // in tone only are used together only if both did.
  pitched: ReadonlySet<string>;
}

// The words Bubbles plays: those recorded alone.
export const bubblePool = <T extends BubbleWord>(words: readonly T[]) =>
  words.filter((word) => word.say === null && word.audio.word !== null);

const alike = (
  a: BubbleWord,
  b: BubbleWord,
  { chars }: Pick<Alikeness, "chars">,
) => soundAlike(a, b) || lookAlike(a, b, chars);

// Whether two words may float side by side.
const together = (
  a: BubbleWord,
  b: BubbleWord,
  { pitched }: Pick<Alikeness, "pitched">,
) =>
  a.word !== b.word &&
  !sameSound(a, b) &&
  (!toneOnly(a, b) || (pitched.has(a.id) && pitched.has(b.id)));

export interface Question<T extends BubbleWord = BubbleWord> {
  target: T;
  // The word and the wrong ones, as they float.
  bubbles: readonly T[];
}

// The word among its wrong ones: as many alike as the step asks for, and words
// of as many syllables that are not alike to fill up.
export function question<T extends BubbleWord>(
  target: T,
  pool: readonly T[],
  step: BubbleStep,
  alikeness: Alikeness,
  random: () => number = Math.random,
): Question<T> {
  const { bubbles, alike: wanted } = PLAN[step];
  const chosen: T[] = [target];
  const others = shuffled(pool, random);
  const take = (upTo: number, fits: (word: T) => boolean) => {
    for (const word of others) {
      if (chosen.length >= upTo) return;
      if (
        fits(word) &&
        chosen.every((other) => together(word, other, alikeness))
      )
        chosen.push(word);
    }
  };
  const long = syllableCount(target);
  const unlike = (word: T) => !alike(target, word, alikeness);
  take(1 + wanted, (word) => alike(target, word, alikeness));
  take(bubbles, (word) => syllableCount(word) === long && unlike(word));
  // Too few of its length, as of four syllables: any that is not alike.
  take(bubbles, unlike);
  return { target, bubbles: shuffled(chosen, random) };
}

// A round: the first ten ranked words, each among its wrong ones. Step 2 takes
// a word that none is like only when there is no other.
export function bubbleRound<T extends BubbleWord>(
  pool: readonly T[],
  {
    level,
    memory,
    started,
    alikeness,
    random = Math.random,
  }: {
    level: number;
    memory: BubblesMemory;
    // The ids of the words that are started.
    started: ReadonlySet<string>;
    alikeness: Alikeness;
    random?: () => number;
  },
): Question<T>[] {
  const step = bubbleStep(memory, level);
  const ranked = rankWords(pool, {
    level,
    history: memory.seen,
    started,
    random,
  });
  const targets: T[] = [];
  if (step === 2)
    for (const word of ranked) {
      if (targets.length === ROUND) break;
      if (
        pool.some(
          (other) =>
            together(word, other, alikeness) && alike(word, other, alikeness),
        )
      )
        targets.push(word);
    }
  for (const word of ranked) {
    if (targets.length === ROUND) break;
    if (!targets.includes(word)) targets.push(word);
  }
  return shuffled(targets, random).map((target) =>
    question(target, pool, step, alikeness, random),
  );
}

// Every recording a round may play.
export const bubbleClips = (round: readonly Question[]): string[] => [
  ...new Set(
    round.flatMap(({ bubbles }) =>
      bubbles.flatMap(({ audio }) => (audio.word ? [audio.word] : [])),
    ),
  ),
];

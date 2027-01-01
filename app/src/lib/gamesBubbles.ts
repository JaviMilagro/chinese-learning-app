// The game Bubbles (docs/vocabulary.md 5.7): a word sounds and is found among a
// few. Its rounds, the wrong words beside each, and what it remembers.

import {
  gameMemory,
  nextStep,
  drawWords,
  masteredOnes,
  ROUND,
  type History,
  type SentenceState as StepState,
  type WordItem,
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
  // The local date.
  on: string,
): BubblesMemory => ({
  ...memory,
  seen: { ...memory.seen, [id]: { missed, on } },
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
) => soundAlike(a, b) || toneOnly(a, b) || lookAlike(a, b, chars);

// Whether two words may float side by side.
const together = (
  a: BubbleWord,
  b: BubbleWord,
  { pitched }: Pick<Alikeness, "pitched">,
) =>
  a.word !== b.word &&
  !sameSound(a, b) &&
  (!toneOnly(a, b) || (pitched.has(a.id) && pitched.has(b.id)));

const written = ({ word }: BubbleWord) => Array.from(word).length;

// The words that can be asked. Not one of two readings, as nobody knows which
// its clip has, nor one that no other is written as long as: its length would
// give it away.
export const bubbleTargets = <T extends BubbleWord>(
  pool: readonly T[],
  alikeness: Alikeness,
) =>
  pool.filter(
    (target) =>
      !target.pinyin.includes("/") &&
      pool.some(
        (other) =>
          written(other) === written(target) &&
          together(target, other, alikeness),
      ),
  );

export interface Question<T extends BubbleWord = BubbleWord> {
  target: T;
  // The word and the wrong ones, as they float.
  bubbles: readonly T[];
}

// The word among its wrong ones: as many alike as the step asks for, and words
// that are not alike to fill up, written as long and of as many syllables where
// there are enough. At step 3 one of them at least is as long in writing.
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
  const unlike = (word: T) => !alike(target, word, alikeness);
  const asWide = (word: T) => written(word) === written(target);
  const asLong = (word: T) => syllableCount(word) === syllableCount(target);
  take(1 + wanted, (word) => alike(target, word, alikeness));
  const likes = chosen.length - 1;
  take(bubbles, (word) => asWide(word) && asLong(word) && unlike(word));
  take(bubbles, (word) => asWide(word) && unlike(word));
  take(bubbles, (word) => asLong(word) && unlike(word));
  // Too few of either, as of four syllables: any that is not alike.
  take(bubbles, unlike);
  // Where the alike words took every place and none is as long in writing as
  // the word, as with 好玩儿, the last of them gives its place to one that is.
  if (step === 3 && !chosen.slice(1).some(asWide)) {
    const at = Math.max(1, likes);
    const rest = chosen.filter((_, i) => i !== at);
    const wide = others.filter(
      (word) =>
        asWide(word) && rest.every((other) => together(word, other, alikeness)),
    );
    const found = wide.find(asLong) ?? wide[0];
    if (found) chosen[at] = found;
  }
  return { target, bubbles: shuffled(chosen, random) };
}

// A round: ten targets drawn by weight, each among its wrong ones, one of them
// mastered at most while there are others. Step 2 takes a word that none is
// like only when there is no other.
export function bubbleRound<T extends BubbleWord>(
  pool: readonly T[],
  {
    level,
    memory,
    items,
    missed,
    right,
    alikeness,
    random = Math.random,
  }: {
    level: number;
    memory: BubblesMemory;
    // The learner's rows of words.
    items: readonly WordItem[];
    // What the device remembers of words (remembered).
    missed: ReadonlySet<string>;
    right?: ReadonlySet<string>;
    alikeness: Alikeness;
    random?: () => number;
  },
): Question<T>[] {
  const step = bubbleStep(memory, level);
  const order = drawWords(bubbleTargets(pool, alikeness), {
    level,
    items,
    missed,
    right,
    random,
  });
  const mastered = masteredOnes(items);
  const targets: T[] = [];
  const take = (from: readonly T[], capped: boolean) => {
    for (const word of from) {
      if (targets.length === ROUND) return;
      const second =
        capped &&
        mastered.has(word.id) &&
        targets.some((other) => mastered.has(other.id));
      if (!second && !targets.includes(word)) targets.push(word);
    }
  };
  if (step === 2)
    take(
      order.filter((word) =>
        pool.some(
          (other) =>
            together(word, other, alikeness) && alike(word, other, alikeness),
        ),
      ),
      true,
    );
  take(order, true);
  take(order, false);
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

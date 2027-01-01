// The Tones game (docs/vocabulary.md 5.7): its words, the partner that sounds
// the same in another tone, its rounds and what it remembers.

import {
  decayedPairs,
  drawn,
  levelWeight,
  WEIGHT,
  masteredKeys,
  missedPair,
  NO_PAIRS,
  oneMastered,
  nextToneStep,
  pairIndex,
  pairTones,
  ROUND,
  type History,
  type Pairs,
  type ToneStep,
  gameMemory,
  type WordItem,
} from "./games";
import type { ToneWord as Entry } from "./content-types";
import { toneless } from "./pinyin";
import { shuffled } from "./shuffle";
import type { Card } from "./words";

export const TONES = [
  { tone: 1, ordinal: "1st", name: "high" },
  { tone: 2, ordinal: "2nd", name: "rising" },
  { tone: 3, ordinal: "3rd", name: "dipping" },
  { tone: 4, ordinal: "4th", name: "falling" },
] as const;

export const ordinalOf = (tone: number) => TONES[tone - 1]?.ordinal ?? "";

export const NOTES = {
  bu: "不 is bù, but bú before a 4th tone.",
  yi: "一 is yī alone, yí before a 4th tone, yì before a 1st, 2nd or 3rd.",
  low3: "Before another tone, the 3rd stays low.",
} as const;

export interface ToneWord {
  id: string;
  level: number;
  rank: number;
  word: string;
  pinyin: string;
  gloss: string;
  // The path of the word's recording.
  audio: string;
  tones: readonly number[];
  note: Entry["note"];
}

// The words of the list up to `level`, with their cards. One without a
// recording, or of three syllables or more, is not used.
export function toneWords(
  entries: readonly Entry[],
  cards: readonly Card[],
  level: number,
): ToneWord[] {
  const byId = new Map(cards.map((card) => [card.id, card]));
  return entries.flatMap(({ wordId, tones, note }) => {
    const card = byId.get(wordId);
    if (!card?.audio.word || card.level > level || tones.length > 2) return [];
    const { id, rank, word, pinyin, gloss } = card;
    return [
      {
        id,
        level: card.level,
        rank,
        word,
        pinyin,
        gloss,
        audio: card.audio.word,
        tones,
        note,
      },
    ];
  });
}

const sound = (word: ToneWord) => toneless(word.pinyin.toLowerCase());

// The word that has the same sound as `word` in `tone`: one syllable each, the
// first introduced if there are several.
export function partnerOf(
  word: ToneWord,
  tone: number,
  pool: readonly ToneWord[],
): ToneWord | undefined {
  if (word.tones.length !== 1 || word.tones[0] === tone) return undefined;
  return pool
    .filter(
      (other) =>
        other.tones.length === 1 &&
        other.tones[0] === tone &&
        sound(other) === sound(word),
    )
    .sort((a, b) => a.rank - b.rank)[0];
}

// The recordings a round may play: its words' and their partners'.
export const clipsOf = (
  words: readonly ToneWord[],
  pool: readonly ToneWord[],
): string[] => [
  ...new Set(
    words.flatMap((word) => [
      word.audio,
      ...TONES.flatMap(({ tone }) => {
        const partner = partnerOf(word, tone, pool);
        return partner ? [partner.audio] : [];
      }),
    ]),
  ),
];

// What the device keeps of this game.
export interface ToneMemory {
  step: ToneStep;
  pairs: Pairs;
  seen: History;
}

export const NEW_TONES: ToneMemory = { step: 1, pairs: NO_PAIRS, seen: {} };

export const { read: readTones, write: withTones } = gameMemory(
  "tones",
  NEW_TONES,
);

export function toneRound(
  pool: readonly ToneWord[],
  {
    level,
    memory,
    items,
    random = Math.random,
  }: {
    level: number;
    memory: ToneMemory;
    // The learner's rows of words.
    items: readonly WordItem[];
    random?: () => number;
  },
): ToneWord[] {
  const one = pool.filter((word) => word.tones.length === 1);
  const mixed = pairTones(memory.pairs);
  const wanted =
    memory.step === 3
      ? pool.filter((word) => word.tones.length === 2)
      : memory.step === 2 && mixed.length > 0
        ? one.filter((word) => mixed.includes(word.tones[0] as number))
        : one;
  const mastered = masteredKeys(items);
  const weight = (word: ToneWord) => {
    const seen = memory.seen[word.id];
    if (seen?.missed) return WEIGHT.missed;
    if (mastered.has(word.id)) return WEIGHT.mastered;
    return seen ? WEIGHT.right : WEIGHT.other;
  };
  // Offline, the step's own words may have no recording here: any that have.
  const order = drawn(
    wanted.length > 0 ? wanted : pool,
    (word) => weight(word) * levelWeight(word, level),
    random,
  );
  // A word missed here last time counts as missed, not as mastered.
  const asMastered = new Set(
    [...mastered].filter((id) => !memory.seen[id]?.missed),
  );
  return shuffled(oneMastered(order, asMastered).slice(0, ROUND), random);
}

// The pairs one answer mixed up: each syllable picked wrong.
export const pairsMissed = (
  tones: readonly number[],
  picks: readonly number[],
): number[] =>
  tones.flatMap((tone, i) => {
    const pick = picks[i];
    return pick === undefined || pick === tone ? [] : [pairIndex(tone, pick)];
  });

// The first answer to a word. The retry at the end of a round is not kept.
export function answered(
  memory: ToneMemory,
  word: ToneWord,
  picks: readonly number[],
): ToneMemory {
  const missed = pairsMissed(word.tones, picks);
  return {
    ...memory,
    pairs: missed.reduce(missedPair, memory.pairs),
    seen: { ...memory.seen, [word.id]: { missed: missed.length > 0 } },
  };
}

// The end of a round: a pair it did not miss fades, and the step moves.
export function roundDone(
  memory: ToneMemory,
  misses: number,
  missed: ReadonlySet<number>,
): ToneMemory {
  const pairs = decayedPairs(memory.pairs, missed);
  const hasPair = pairTones(pairs).length > 0;
  return { ...memory, pairs, step: nextToneStep(memory.step, misses, hasPair) };
}

// What the end of a round says of the next one.
export function nextLine({ step, pairs }: ToneMemory): string {
  if (step === 3) return "Next round: two syllables";
  const tones = step === 2 ? pairTones(pairs).map(ordinalOf) : [];
  const last = tones.pop();
  return last
    ? `Next round: ${tones.join(", ")} or ${last} tone`
    : "Next round: one syllable";
}

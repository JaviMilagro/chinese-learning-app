// "Words I know" (docs/vocabulary.md), and what the device alone keeps of the
// words: none of it is sent.

import type { Card } from "./words";

export const SCREEN = 10;

// One screen confirmed with its button and not stored yet, which Undo can still
// take back.
interface KnownScreen {
  level: number;
  // The words to be stored as known.
  known: readonly { id: string; rank: number }[];
  // When its button was tapped: the words were marked then, however late they
  // are stored.
  at: string;
  // Those tapped as not known.
  unknown: readonly string[];
}

export interface WordsMemory {
  // The words tapped as not known: not asked again.
  asked: readonly string[];
  pending: KnownScreen | null;
  // The levels whose Ready card was closed.
  dismissed: readonly number[];
  // The new words missed on `date`, which get no right day that day.
  missed: { date: string; ids: readonly string[] } | null;
}

export const NO_MEMORY: WordsMemory = {
  asked: [],
  pending: null,
  dismissed: [],
  missed: null,
};

export const missedOn = (
  { missed }: WordsMemory,
  id: string,
  date: string,
): boolean => missed?.date === date && missed.ids.includes(id);

export const withMissed = (
  memory: WordsMemory,
  id: string,
  date: string,
): WordsMemory => ({
  ...memory,
  missed: {
    date,
    ids: [
      ...(memory.missed?.date === date ? memory.missed.ids : []).filter(
        (other) => other !== id,
      ),
      id,
    ],
  },
});

// The level's words still to ask, in curriculum order: not started, not tapped
// as unknown and not on the screen waiting to be stored. The next screen is the
// first SCREEN of them; the row is gone when there is none.
export function wordsToAsk(
  cards: readonly Card[],
  level: number,
  items: readonly { itemKey: string; startedAt: string | null }[],
  { asked, pending }: WordsMemory,
): Card[] {
  const word = (id: string) => id.replace(/@.*/, "");
  const done = new Set(
    [
      ...items.filter((i) => i.startedAt !== null).map((i) => i.itemKey),
      ...asked,
      ...(pending?.known.map((k) => k.id) ?? []),
      ...(pending?.unknown ?? []),
    ].map(word),
  );
  return cards
    .filter((c) => c.level === level && !c.sense && !done.has(word(c.id)))
    .toSorted((a, b) => a.rank - b.rank);
}

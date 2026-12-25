// The daily new words and the progress through the list (docs/vocabulary.md
// 5.1). No study history is kept: both come from the rows as they are.

import { isMastered } from "../../lib/srs";
import type { ReviewItem } from "../../data/functions";
import type { Card } from "../../lib/words";

export const DAILY_WORDS = 5;

// `done` counts the level's own words started today, saved ones aside. `words`
// are the next ones by rank: what is left of the five, or five extra.
export function dailyWords(
  cards: readonly Card[],
  level: number,
  items: readonly ReviewItem[],
  now: Date,
) {
  const today = now.toDateString();
  const started = new Set(
    items.filter((item) => item.startedAt !== null).map((i) => i.itemKey),
  );
  const done = items.filter(
    (item) =>
      item.source === "level" &&
      item.startedAt !== null &&
      new Date(item.startedAt).toDateString() === today,
  ).length;
  const words = cards
    .filter((card) => card.level === level && !started.has(card.id))
    .toSorted((a, b) => a.rank - b.rank)
    .slice(0, done < DAILY_WORDS ? DAILY_WORDS - done : DAILY_WORDS);
  return { done, words };
}

// Each word counts once: a later sense is not a second word.
export function progress(cards: readonly Card[], items: readonly ReviewItem[]) {
  const states = new Map(items.map((item) => [item.itemKey, item]));
  const words = cards.filter((card) => card.sense === null);
  const started = words.flatMap((card) => {
    const item = states.get(card.id);
    return item && item.startedAt !== null ? [item] : [];
  });
  const mastered = started.filter(isMastered).length;
  return {
    total: words.length,
    mastered,
    learning: started.length - mastered,
  };
}

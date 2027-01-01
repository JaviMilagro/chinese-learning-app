// The daily new words (docs/vocabulary.md 5.1). No study history is kept: they
// come from the rows as they are.

import { DAILY_WORDS } from "../../lib/config";
import { plural } from "../../lib/format";
import type { ReviewItem } from "../../data/functions";
import { isMastered } from "../../lib/srs";
import type { Card } from "../../lib/words";

// "Daily Life", "Daily Life & Education" or "Daily Life to Workplace".
export function topicRange(words: readonly Card[]) {
  const topics = [...new Set(words.map((word) => word.topic))];
  return topics.length > 2
    ? `${String(topics[0])} to ${String(topics.at(-1))}`
    : topics.join(" & ");
}

// The goal is about the day: `done` counts every word started today, of any
// level and from any source, but not one that is mastered, or the words marked
// as known would fill it. `words` are the level's next ones by rank: what is
// left of the five, or five extra.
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
      item.startedAt !== null &&
      !isMastered(item) &&
      new Date(item.startedAt).toDateString() === today,
  ).length;
  const words = cards
    .filter((card) => card.level === level && !started.has(card.id))
    .toSorted((a, b) => a.rank - b.rank)
    .slice(0, done < DAILY_WORDS ? DAILY_WORDS - done : DAILY_WORDS);
  return { done, words };
}

// What the button to Learn says. `first` is a learner who has started nothing.
export function learnLabel(done: number, first: boolean, words: number) {
  if (done >= DAILY_WORDS) return `Learn ${plural(words, "extra word")}`;
  return first
    ? `Start your first ${plural(words, "word")}`
    : `Learn ${plural(words, "new word")}`;
}

// The words a learner can browse at a level, in the order shown.

import { matches } from "../../lib/pinyin";
import type { Card } from "../../lib/words";

// docs/vocabulary.md 3.2: the order of the official topics.
const TOPICS: readonly Card["topic"][] = [
  "Basic Info",
  "Daily Life",
  "Education",
  "Workplace",
  "Nature & Environment",
  "Contemporary Society",
  "Culture & Traditions",
];

// docs/vocabulary.md 7a: vocabulary builds up. The level's own words come
// first, then each level below it, all in the order of introduction.
export const inBrowseOrder = (cards: readonly Card[]): readonly Card[] =>
  cards.toSorted((a, b) => b.level - a.level || a.rank - b.rank);

// The topics that have words among these cards.
export const topicsOf = (cards: readonly Card[]) =>
  TOPICS.filter((topic) => cards.some((card) => card.topic === topic));

export const filterCards = (
  cards: readonly Card[],
  { topic, query }: { topic: string | null; query: string },
) =>
  cards.filter(
    (card) => (topic === null || card.topic === topic) && matches(query, card),
  );

// The words a learner can browse at a level, in the order shown.

import { matches, ranking } from "../../lib/pinyin";
import type { Card } from "../../lib/words";

// docs/vocabulary.md 3.1 and 3.2: the official topics, in their order. A topic
// of the content that is missing here does not compile.
const TOPIC_ORDER: Record<Card["topic"], true> = {
  "Basic Info": true,
  "Daily Life": true,
  Education: true,
  Workplace: true,
  "Nature & Environment": true,
  "Contemporary Society": true,
  "Culture & Traditions": true,
};
const TOPICS = Object.keys(TOPIC_ORDER) as Card["topic"][];

// docs/vocabulary.md 7a: vocabulary builds up. The level's own words come
// first, then each level below it, all in the order of introduction.
export const inBrowseOrder = (cards: readonly Card[]): readonly Card[] =>
  cards.toSorted((a, b) => b.level - a.level || a.rank - b.rank);

// The topics that have words among these cards.
export const topicsOf = (cards: readonly Card[]) =>
  TOPICS.filter((topic) => cards.some((card) => card.topic === topic));

// The cards that match, the best matches of a search first. Equals keep the
// order they came in.
export function filterCards(
  cards: readonly Card[],
  { topic, query }: { topic: string | null; query: string },
) {
  const found = cards.filter(
    (card) => (topic === null || card.topic === topic) && matches(query, card),
  );
  const rank = ranking(query);
  const ranks = new Map(found.map((card) => [card, rank(card)]));
  return found.toSorted((a, b) => Number(ranks.get(a)) - Number(ranks.get(b)));
}

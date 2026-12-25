// The words a learner can browse at a level, in the order shown.

import { matches, searchKey } from "../../lib/pinyin";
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

// Notes such as "(measure word)" are not part of a meaning.
const NOTES = /\([^)]*\)|\[[^\]]*\]/g;

// "he, him" is the meanings "he" and "him"; "to go" is also "go".
const alternatives = (meaning: string) =>
  meaning
    .replace(NOTES, "")
    .split(/[,;/]/)
    .map((part) => part.trim().replace(/^to /, ""));

// How well a word that matches does so, the best lowest, as queryRank in the
// prototype: the hanzi or a whole meaning; the whole pinyin; the start of
// either, or a whole word of a meaning; anywhere inside.
function ranker(query: string) {
  // As matches() reads it: a space between two hanzi is not part of a word.
  const text = query
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/(?<=\p{Script=Han})\s+(?=\p{Script=Han})/gu, "");
  const bare = text.replace(/^to /, "");
  const [typed = ""] = searchKey({ pinyin: text });
  const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const word = new RegExp(`(^|[^a-z])${escaped}($|[^a-z])`);
  return (card: Card) => {
    const meanings = card.meanings.map((m) => m.toLowerCase());
    if (card.word === text || meanings.flatMap(alternatives).includes(bare))
      return 0;
    const keys = searchKey(card);
    if (keys.includes(typed)) return 1;
    const begins =
      card.word.startsWith(text) ||
      (typed !== "" && keys.some((key) => key.startsWith(typed)));
    return begins || meanings.some((m) => word.test(m)) ? 2 : 3;
  };
}

// The cards that match, the best matches of a search first. Equals keep the
// order they came in.
export function filterCards(
  cards: readonly Card[],
  { topic, query }: { topic: string | null; query: string },
) {
  const found = cards.filter(
    (card) => (topic === null || card.topic === topic) && matches(query, card),
  );
  // A query with nothing to look for leaves the list as it was.
  if (!/[\p{L}\p{N}]/u.test(query)) return found;
  const rank = ranker(query);
  const ranks = new Map(found.map((card) => [card, rank(card)]));
  return found.toSorted((a, b) => Number(ranks.get(a)) - Number(ranks.get(b)));
}

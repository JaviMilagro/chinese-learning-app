// The progress through the word list (docs/vocabulary.md 5.1), which Vocabulary
// and the profile show. It comes from the rows as they are.

import { isMastered, type SrsState } from "./srs";
import type { Card } from "./words";

// Each word counts once: a later sense is not a second word, and learning
// either of them starts it.
export function progress(
  cards: readonly Card[],
  items: readonly (SrsState & { itemKey: string })[],
) {
  const states = new Map(items.map((item) => [item.itemKey, item]));
  // Whether each started word is mastered, by the id of its first card.
  const started = new Map<string, boolean>();
  for (const { id } of cards) {
    const item = states.get(id);
    if (!item || item.startedAt === null) continue;
    const word = id.replace(/@.*/, "");
    started.set(word, started.get(word) === true || isMastered(item));
  }
  const mastered = [...started.values()].filter(Boolean).length;
  return {
    total: cards.filter((card) => card.sense === null).length,
    mastered,
    learning: started.size - mastered,
  };
}

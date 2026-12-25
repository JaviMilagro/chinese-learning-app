// A stored word as a list or a review shows it, with its card or without one.

import type { ReviewItem } from "../../data/functions";
import type { Card } from "../../lib/words";

// An empty string is as good as none.
const text = (value: unknown) =>
  typeof value === "string" && value !== "" ? value : undefined;

// A word with no card is shown from what was kept when it was saved.
export function shownWord(item: ReviewItem, card: Card | undefined) {
  const [word = "", pinyin = ""] = item.itemKey.split(/[|@]/);
  const kept: Partial<Record<string, unknown>> = { ...item.snapshot };
  const meanings: unknown[] = Array.isArray(kept.meanings) ? kept.meanings : [];
  return {
    item,
    card,
    word: card?.word ?? text(kept.word) ?? word,
    pinyin: card?.pinyin ?? text(kept.pinyin) ?? pinyin,
    meanings: card?.meanings ?? meanings.flatMap((m) => text(m) ?? []),
  };
}

// A stored word as a list or a review shows it, with its card or without one.

import type { Card } from "./words";

// An empty string is as good as none.
const text = (value: unknown) =>
  typeof value === "string" && value !== "" ? value : undefined;

// A word with no card is shown from what was kept when it was saved.
export function shownWord<Item extends { itemKey: string; snapshot: unknown }>(
  item: Item,
  card: Card | undefined,
) {
  const [word = "", pinyin = ""] = item.itemKey.split(/[|@]/);
  const kept = Object(item.snapshot) as Partial<Record<string, unknown>>;
  const meanings: unknown[] = Array.isArray(kept.meanings) ? kept.meanings : [];
  return {
    item,
    card,
    word: card?.word ?? text(kept.word) ?? word,
    pinyin: card?.pinyin ?? text(kept.pinyin) ?? pinyin,
    meanings: card?.meanings ?? meanings.flatMap((m) => text(m) ?? []),
  };
}

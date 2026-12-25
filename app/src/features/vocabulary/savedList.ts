// The words saved from Talk To Me and Test Me (docs/vocabulary.md 5.1 and 7a).

import type { ReviewItem } from "../../data/functions";
import { sourceTone } from "../../lib/theme";
import type { Card } from "../../lib/words";

export const SOURCES = [
  {
    id: "talk",
    source: "saved_from_talk",
    label: "Talk To Me",
    tone: sourceTone.talk,
  },
  {
    id: "test",
    source: "saved_from_test",
    label: "Test Me",
    tone: sourceTone.test,
  },
] as const;

// The filter an address names; null for every source.
export const sourceOf = (id: string | null) =>
  SOURCES.find((s) => s.id === id) ?? null;

// Only a saved word has a level it was saved at: the database holds to it.
type Saved = ReviewItem & { savedAtLevel: number };

// What was saved while practising this level or below: this level's first, then
// each level under it, the newest first within one.
export const savedItems = (items: readonly ReviewItem[], level: number) =>
  items
    .filter(
      (item): item is Saved =>
        item.savedAtLevel !== null && item.savedAtLevel <= level,
    )
    .toSorted(
      (a, b) =>
        b.savedAtLevel - a.savedAtLevel ||
        String(b.savedAt).localeCompare(String(a.savedAt)),
    );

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

export function savedWords(
  items: readonly ReviewItem[],
  level: number,
  cards: readonly Card[],
  source: string | null,
) {
  const byId = new Map(cards.map((card) => [card.id, card]));
  const only = sourceOf(source)?.source;
  return savedItems(items, level)
    .filter((item) => !only || item.source === only)
    .map((item) => shownWord(item, byId.get(item.itemKey)));
}

// The deck: the words with a card that have not been started.
export const toStudy = (words: ReturnType<typeof savedWords>) =>
  words.flatMap(({ card, item }) =>
    card && item.startedAt === null ? [card] : [],
  );

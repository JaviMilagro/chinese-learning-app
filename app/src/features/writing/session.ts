// Which characters are practised (docs/writing.md §5.3), and which are in
// Review mistakes (docs/srs.md, How each section picks the rating).

import type { ReviewItem } from "../../data/functions";
import { isDue, status } from "../../lib/srs";
import { cards, cardsOf } from "./cards";

// The sizes of quick handwriting; the first is picked at the start.
export const SIZES = [5, 10, 20] as const;
// The part of a session that overdue characters take first.
const OVERDUE_SHARE = 0.6;

const earlier = (a: ReviewItem, b: ReviewItem) =>
  Date.parse(a.dueAt ?? "") - Date.parse(b.dueAt ?? "");

export function pickSession(
  level: number,
  size: number,
  items: readonly ReviewItem[],
  now: Date,
): string[] {
  const pool = cardsOf(level).map((card) => card.char);
  const stored = new Map(items.map((item) => [item.itemKey, item]));
  const started = pool
    .flatMap((char) => {
      const item = stored.get(char);
      return item?.startedAt ? [item] : [];
    })
    .toSorted(earlier);
  const keys = (list: readonly ReviewItem[]) => list.map((i) => i.itemKey);
  const overdue = keys(started.filter((item) => isDue(item.dueAt, now)));
  const upcoming = keys(started.filter((item) => !isDue(item.dueAt, now)));
  const unseen = pool.filter((char) => !stored.get(char)?.startedAt);
  const first = Math.floor(size * OVERDUE_SHARE);
  return [
    ...overdue.slice(0, first),
    ...unseen,
    ...overdue.slice(first),
    ...upcoming,
  ].slice(0, size);
}

// Saved from Test Me and not rated yet.
const waiting = (item: ReviewItem) =>
  item.source === "saved_from_test" && item.lastRating === null;

// Those saved from Test Me and not rated yet first, then the one due longest.
// What a test saved shows at any level until it is rated Good or Easy; a
// character without a card cannot be written.
export function mistakes(
  level: number,
  items: readonly ReviewItem[],
  now: Date,
): string[] {
  const all = new Set(cards.map((card) => card.char));
  const ofLevel = new Set(cardsOf(level).map((card) => card.char));
  const saved = items.filter((item) => waiting(item) && all.has(item.itemKey));
  const listable = (item: ReviewItem) =>
    ofLevel.has(item.itemKey) ||
    (item.source === "saved_from_test" && all.has(item.itemKey));
  const missed = items
    .filter((item) => status(item, now) === "mistake" && listable(item))
    .toSorted(earlier);
  return [...saved, ...missed].map((item) => item.itemKey);
}

// The studied characters of the level that are not in the list, soonest first.
export function upcoming(
  level: number,
  items: readonly ReviewItem[],
  now: Date,
): string[] {
  const listed = new Set(mistakes(level, items, now));
  const ofLevel = new Set(cardsOf(level).map((card) => card.char));
  return items
    .filter(
      (item) =>
        item.startedAt !== null &&
        ofLevel.has(item.itemKey) &&
        !listed.has(item.itemKey),
    )
    .toSorted(earlier)
    .map((item) => item.itemKey);
}

// A session is its characters in order, in the address.
export const practiseAddress = (chars: readonly string[]) =>
  `/writing/practise?${new URLSearchParams({ chars: chars.join("") }).toString()}`;

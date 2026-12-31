// docs/vocabulary.md 5.1.

import { expect, test } from "vitest";
import { levelProgress, progress } from "./progress";
import { NEW_STATE, type SrsState } from "./srs";
import type { Card } from "./words";

// A card of HSK 1 with one sense, unless it says otherwise.
const card = (id: string, more: Partial<Card> = {}) =>
  ({ id, level: 1, sense: null, ...more }) as Card;
const item = (itemKey: string, more: Partial<SrsState> = {}) => ({
  ...NEW_STATE,
  itemKey,
  startedAt: "2026-03-10T12:00:00Z",
  ...more,
});

test("mastered from 21 days; any other started word is learning", () => {
  const cards = [card("a"), card("b"), card("c"), card("d")];
  const rows = [
    item("a", { intervalDays: 21 }),
    item("b", { intervalDays: 20 }),
    item("c", { startedAt: null }),
  ];
  expect(progress(cards, rows)).toEqual({
    total: 4,
    mastered: 1,
    learning: 1,
  });
});

test("a word is started once any of its cards is", () => {
  const cards = [card("a"), card("a@3", { level: 3, sense: 3 })];
  expect(progress(cards, [item("a@3")])).toEqual({
    total: 1,
    mastered: 0,
    learning: 1,
  });
});

test("progress counts each word once", () => {
  const cards = [card("a"), card("b"), card("a@3", { level: 3, sense: 3 })];
  expect(
    progress(cards, [item("a", { intervalDays: 21 }), item("a@3")]),
  ).toEqual({ total: 2, mastered: 1, learning: 0 });
});

// docs/vocabulary.md 5.1 and docs/srs.md, Ready: the level's own words, 90 %
// of them rounded up.
test.each([
  [300, 270],
  [197, 178],
  [496, 447],
])("of %i words, %i mastered are ready", (total, needed) => {
  const cards = Array.from({ length: total }, (_, i) =>
    card(`w${String(i)}`, { level: 2 }),
  );
  const mastered = (n: number) =>
    cards.slice(0, n).map((c) => item(c.id, { intervalDays: 21 }));
  expect(levelProgress(cards, 2, mastered(needed - 1))).toMatchObject({
    total,
    needed,
    ready: false,
  });
  expect(levelProgress(cards, 2, mastered(needed)).ready).toBe(true);
});

test("a level counts its own words alone, by any of their cards", () => {
  const cards = [
    card("under", { level: 1 }),
    card("a", { level: 2 }),
    card("b", { level: 2 }),
    card("a@3", { level: 3, sense: 3 }),
    card("under@2", { level: 2, sense: 2 }),
  ];
  const rows = [
    item("under", { intervalDays: 21 }),
    item("under@2", { intervalDays: 21 }),
    item("a@3", { intervalDays: 21 }),
  ];
  expect(levelProgress(cards, 2, rows)).toMatchObject({
    total: 2,
    mastered: 1,
    learning: 0,
  });
  expect(levelProgress(cards, 3, rows)).toMatchObject({
    total: 0,
    ready: false,
  });
});

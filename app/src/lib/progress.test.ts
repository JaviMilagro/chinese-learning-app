// docs/vocabulary.md 5.1.

import { expect, test } from "vitest";
import { progress } from "./progress";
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

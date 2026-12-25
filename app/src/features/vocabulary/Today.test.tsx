// The daily new words: docs/vocabulary.md 5.1 and 9.1.

import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import type { ReviewItem } from "../../data/functions";
import type { Card } from "../../lib/words";
import { dailyWords, progress } from "./daily";
import { blank, open, shell } from "./testing";

const now = new Date("2026-03-10T12:00:00");
const card = (
  id: string,
  rank: number,
  level = 1,
  sense: number | null = null,
) => ({ id, rank, level, sense }) as unknown as Card;
const item = (itemKey: string, more: Partial<ReviewItem> = {}) =>
  ({
    itemKey,
    source: "level",
    startedAt: now.toISOString(),
    intervalDays: 0,
    ...more,
  }) as ReviewItem;
const ids = (cards: readonly Card[]) => cards.map((c) => c.id).join("");
const deck = [
  card("g", 7),
  ...["a", "b", "c", "d", "e", "f"].map((id, i) => card(id, i + 1)),
  card("z", 0, 2),
];

test("five a day, by rank, less those done today", () => {
  expect(ids(dailyWords(deck, 1, [], now).words)).toBe("abcde");
  const some = [
    item("a"),
    item("b", { source: "saved_from_talk" }),
    item("c", { startedAt: "2026-03-09T12:00:00Z" }),
    item("d", { startedAt: null }),
  ];
  const { done, words } = dailyWords(deck, 1, some, now);
  expect(done).toBe(1);
  expect(ids(words)).toBe("defg");
});

test("after the five, five extra", () => {
  const five = ["a", "b", "c", "d", "e"].map((id) => item(id));
  expect(ids(dailyWords(deck, 1, five, now).words)).toBe("fg");
});

test("progress counts each word once", () => {
  const cards = [card("a", 1), card("b", 2), card("a@3", 3, 3, 3)];
  expect(
    progress(cards, [item("a", { intervalDays: 21 }), item("a@3")]),
  ).toEqual({ total: 2, mastered: 1, learning: 0 });
});

test("a new learner sees the five words ahead", async () => {
  await open(1);
  expect(await screen.findByText("0 / 5")).toBeInTheDocument();
  expect(screen.getByText("300 new")).toBeInTheDocument();
  expect(screen.getAllByRole("listitem")).toHaveLength(5 + 3);
});

test("the goal shows what was done today", async () => {
  shell.server.items(shell.me).set("word 的|de", {
    ...blank("的|de"),
    started_at: new Date().toISOString(),
  });
  await open(1);
  expect(await screen.findByText("1 / 5")).toBeInTheDocument();
  expect(screen.getByText("1 / 300")).toBeInTheDocument();
  expect(screen.getByText("299 new")).toBeInTheDocument();
});

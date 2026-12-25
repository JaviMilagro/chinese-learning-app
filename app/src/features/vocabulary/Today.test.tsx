// The daily new words: docs/vocabulary.md 5.1, 5.2 and 9.1.

import { act, fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { putReviews, type ReviewItem } from "../../data/functions";
import { NEW_STATE } from "../../lib/srs";
import { wordsOfLevel, type Card } from "../../lib/words";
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

const click = (name: string | RegExp) => {
  fireEvent.click(screen.getByRole("button", { name }));
};
const heading = () => screen.getByRole("heading", { level: 1 }).textContent;

test("a new learner learns five words and sees them", async () => {
  await open(1);
  fireEvent.click(
    await screen.findByRole("button", { name: "Start your first 5 words" }),
  );
  await screen.findByText("HSK 1 NEW WORDS");
  const seen: string[] = [];
  for (let i = 1; i <= 5; i++) {
    expect(screen.getByText(`${String(i)} / 5`)).toBeInTheDocument();
    seen.push(heading());
    click(i === 2 ? /Already know/ : /Add (to review|& finish)/);
    if (i === 2)
      expect(
        screen.getByText(/marked known · checks back in 4 days/),
      ).toBeInTheDocument();
  }
  expect(new Set(seen).size).toBe(5);
  expect(
    screen.getByText("5 words added to your schedule"),
  ).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(shell.server.items(shell.me).size).toBe(5);
  });
});

test("the goal shows what was done today", async () => {
  shell.server.items(shell.me).set("word 的|de", {
    ...blank("的|de"),
    started_at: new Date().toISOString(),
  });
  await open(1);
  expect(await screen.findByText("1 / 5")).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Learn 4 new words" }),
  ).toBeInTheDocument();
  expect(screen.getByText("1 / 300")).toBeInTheDocument();
  expect(screen.getByText("299 new")).toBeInTheDocument();
});

// docs/vocabulary.md 5.2: a word started elsewhere meanwhile is passed by.
test("a started word does not end the session, and each card starts closed", async () => {
  await open(1, "/vocabulary/learn");
  await screen.findByText("HSK 1 NEW WORDS");
  const first = heading();
  click("Character meanings");
  click(/Add to review/);
  expect(
    screen.getByRole("button", { name: "Character meanings" }),
  ).toHaveAttribute("aria-expanded", "false");
  const second = heading();
  const [card] = (await wordsOfLevel(1)).filter((c) => c.word === second);
  await act(() =>
    putReviews([
      {
        ...NEW_STATE,
        startedAt: new Date().toISOString(),
        kind: "word",
        itemKey: String(card?.id),
        level: 1,
      },
    ]),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Done" }));
  expect(screen.getByText("3 / 5")).toBeInTheDocument();
  expect(heading()).not.toBe(first);
});

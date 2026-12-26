// The daily new words: docs/vocabulary.md 5.1, 5.2 and 9.1.

import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { putReviews, setLevel, type ReviewItem } from "../../data/functions";
import { NEW_STATE } from "../../lib/srs";
import { wordsOfLevel, type Card } from "../../lib/words";
import { dailyWords, progress, topicRange } from "./daily";
import { blank, click, heading, open, shell } from "./testing";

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

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

test("five a day, by rank, less those started today", () => {
  expect(ids(dailyWords(deck, 1, [], now).words)).toBe("abcde");
  const some = [
    item("a"),
    item("b", { source: "saved_from_talk" }),
    item("c", { startedAt: "2026-03-09T12:00:00Z" }),
    item("d", { startedAt: null }),
  ];
  const { done, words } = dailyWords(deck, 1, some, now);
  // A saved word counts.
  expect(done).toBe(2);
  expect(ids(words)).toBe("def");
  // So does a word of another level.
  expect(dailyWords(deck, 1, [...some, item("z")], now).done).toBe(3);
});

test("after the five, five extra", () => {
  const five = ["a", "b", "c", "d", "e"].map((id) => item(id));
  expect(ids(dailyWords(deck, 1, five, now).words)).toBe("fg");
});

test("today is the learner's day, not the day in UTC", () => {
  vi.stubEnv("TZ", "Asia/Shanghai");
  const noon = new Date("2026-03-10T12:00:00+08:00");
  const at = (id: string, startedAt: string) => item(id, { startedAt });
  const done = (row: ReviewItem) => dailyWords(deck, 1, [row], noon).done;
  // 02:00 today and 01:00 tomorrow in Shanghai.
  expect(done(at("a", "2026-03-09T18:00:00Z"))).toBe(1);
  expect(done(at("b", "2026-03-10T17:00:00Z"))).toBe(0);
});

test("when the level runs out, fewer words or none", () => {
  const all = ["a", "b", "c", "d", "e", "f", "g"].map((id) => item(id));
  expect(ids(dailyWords(deck, 1, all.slice(0, 5), now).words)).toBe("fg");
  expect(dailyWords(deck, 1, all, now).words).toEqual([]);
});

test("the topic line names one, two or a range of topics", () => {
  const of = (...topics: string[]) =>
    topicRange(topics.map((topic) => ({ topic }) as unknown as Card));
  expect(of("A", "A")).toBe("A");
  expect(of("A", "B", "A")).toBe("A & B");
  expect(of("A", "B", "C")).toBe("A to C");
});

test("mastered from 21 days; any other started word is learning", () => {
  const cards = [card("a", 1), card("b", 2), card("c", 3), card("d", 4)];
  const rows = [
    item("a", { intervalDays: 21 }),
    item("b", { intervalDays: 20 }),
    item("c", { startedAt: null, source: "saved_from_talk" }),
  ];
  expect(progress(cards, rows)).toEqual({
    total: 4,
    mastered: 1,
    learning: 1,
  });
});

test("a word is started once any of its cards is", () => {
  const cards = [card("a", 1), card("a@3", 2, 3, 3)];
  expect(progress(cards, [item("a@3")])).toEqual({
    total: 1,
    mastered: 0,
    learning: 1,
  });
});

test("progress counts each word once", () => {
  const cards = [card("a", 1), card("b", 2), card("a@3", 3, 3, 3)];
  expect(
    progress(cards, [item("a", { intervalDays: 21 }), item("a@3")]),
  ).toEqual({ total: 2, mastered: 1, learning: 0 });
});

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
  // Nothing is due, so the summary does not offer a review.
  expect(screen.queryByRole("button", { name: "Review due words" })).toBeNull();
  expect(
    screen.getByText("5 words added to your schedule"),
  ).toBeInTheDocument();
  const counted = (label: string) =>
    screen.getByText(label, { selector: "p" }).textContent;
  expect(counted("Added to review · Tomorrow")).toBe(
    "4Added to review · Tomorrow",
  );
  expect(counted("Already know · In 4 days")).toBe("1Already know · In 4 days");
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
  // Words of one character have nothing to open.
  for (const { id, word } of await wordsOfLevel(1))
    if (word.length === 1)
      shell.server.items(shell.me).set(`word ${id}`, {
        ...blank(id),
        started_at: "2026-01-01T00:00:00Z",
        reps: 1,
        due_at: "2099-01-01T00:00:00Z",
      });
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
  const done = await screen.findByRole("button", { name: "Done" });
  // The second click of a double click passes nothing.
  fireEvent.click(done, { detail: 2 });
  expect(screen.getByText("2 / 5")).toBeInTheDocument();
  fireEvent.click(done);
  expect(screen.getByText("3 / 5")).toBeInTheDocument();
  expect(heading()).not.toBe(first);
  for (let i = 3; i <= 5; i++) click(/Add (to review|& finish)/);
  // The word passed with Done was not learned here.
  expect(
    screen.getByText("4 words added to your schedule"),
  ).toBeInTheDocument();
  expect(screen.queryByText(second)).not.toBeInTheDocument();
});

const started = (id: string, at = new Date(), interval = 1) => {
  shell.server.items(shell.me).set(`word ${id}`, {
    ...blank(id),
    started_at: at.toISOString(),
    interval_days: interval,
  });
};

test("the tiles are the next five, and the goal stops at 5 / 5", async () => {
  await open(1);
  await screen.findByText("0 / 5");
  const tiles = () =>
    screen
      .getAllByRole("listitem")
      .slice(0, 5)
      .map((tile) => tile.textContent);
  const cards = await wordsOfLevel(1);
  const next = cards.toSorted((a, b) => a.rank - b.rank);
  expect(tiles()).toEqual(next.slice(0, 5).map((c) => c.word + c.pinyin));
});

test("six started today still read 5 / 5", async () => {
  const cards = await wordsOfLevel(1);
  for (const c of cards.slice(0, 6)) started(c.id);
  await open(1);
  expect(await screen.findByText("5 / 5")).toBeInTheDocument();
});

test("the bar's shares are the words mastered and learning", async () => {
  const [a, b, c] = await wordsOfLevel(1);
  for (const [card, days] of [
    [a, 30],
    [b, 1],
    [c, 1],
  ] as const)
    started(String(card?.id), new Date(), days);
  await open(1);
  await screen.findByText("3 / 300");
  const widths = [...document.querySelectorAll<HTMLElement>("[style*=width]")];
  expect(widths.map((bar) => parseFloat(bar.style.width))).toEqual([
    expect.closeTo(1 / 3),
    expect.closeTo(2 / 3),
  ]);
});

test("the goal starts again when the day turns", async () => {
  started("的|de");
  await open(1);
  await screen.findByText("1 / 5");
  // The screen listens from an effect, which runs after the words show.
  await act(() => Promise.resolve());
  vi.setSystemTime(Date.now() + 86_400_000);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(screen.getByText("0 / 5")).toBeInTheDocument();
});

test("a learner who has started every word is told so", async () => {
  for (const c of await wordsOfLevel(1)) started(c.id);
  await open(1);
  expect(
    await screen.findByText("You have started every HSK 1 word."),
  ).toBeInTheDocument();
  // Nothing is left to learn.
  expect(screen.queryByRole("button", { name: /^Learn/ })).toBeNull();
});

test("only someone with nothing started is asked to start", async () => {
  await open(1);
  const button = await screen.findByRole("button", {
    name: "Start your first 5 words",
  });
  // The second click of a double click opens nothing more.
  fireEvent.click(button, { detail: 2 });
  expect(location.pathname).toBe("/vocabulary");
  await act(() =>
    putReviews([
      {
        ...NEW_STATE,
        startedAt: "2026-03-01T00:00:00+00:00",
        kind: "word",
        itemKey: "的|de",
        level: 1,
      },
    ]),
  );
  expect(
    await screen.findByRole("button", { name: "Learn 5 new words" }),
  ).toBeInTheDocument();
});

test("after five, the button offers extra words", async () => {
  for (const c of (await wordsOfLevel(1)).slice(0, 5)) started(c.id);
  await open(1);
  expect(
    await screen.findByRole("button", { name: "Learn 5 extra words" }),
  ).toBeInTheDocument();
});

test("a summary seen after midnight counts its dates from the new day", async () => {
  vi.setSystemTime(new Date("2026-03-10T23:59:00"));
  await open(1, "/vocabulary/learn?word=%E8%8C%B6%7Cch%C3%A1");
  fireEvent.click(await screen.findByRole("button", { name: /Add & finish/ }));
  expect(screen.getByText("Tomorrow")).toBeInTheDocument();
  vi.setSystemTime(new Date("2026-03-11T00:01:00"));
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(screen.getByText("Today")).toBeInTheDocument();
});

test("a level changed elsewhere starts the session again", async () => {
  await open(1, "/vocabulary/learn");
  await screen.findByText("HSK 1 NEW WORDS");
  click(/Add to review/);
  await act(() => setLevel(2));
  expect(await screen.findByText("HSK 2 NEW WORDS")).toBeInTheDocument();
  // The word just added counts towards today's five.
  expect(screen.getByText("1 / 4")).toBeInTheDocument();
});

const headings = () =>
  screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);

test("with words waiting the review comes first and is the main thing", async () => {
  started("的|de", new Date("2026-03-01T00:00:00Z"));
  const row = shell.server.items(shell.me).get("word 的|de");
  Object.assign(row ?? {}, { due_at: "2026-03-02T00:00:00Z" });
  await open(1);
  const start = await screen.findByRole("button", { name: "Start review" });
  expect(headings()[0]).toBe("Review due words");
  const learn = screen.getByRole("button", { name: /^Learn/ });
  expect(learn.className).not.toBe(start.className);
  // The second click of a double click opens nothing.
  fireEvent.click(start, { detail: 2 });
  expect(location.pathname).toBe("/vocabulary");
});

test("a learner with nothing studied sees the new words first", async () => {
  await open(1);
  await screen.findByRole("button", { name: "Start your first 5 words" });
  expect(headings()[0]).toBe("Today’s new words");
});

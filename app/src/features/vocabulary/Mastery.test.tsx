// Words mastered by playing, as the screens show it: docs/vocabulary.md 5.1,
// 5.5 and 5.7, docs/srs.md, Right days.

import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { localDate } from "../../lib/srs";
import { fakeMedia } from "../../lib/test-media";
import { wordsOfLevel, type Card } from "../../lib/words";
import { blank, click, heading, open, shell } from "./testing";

vi.mock("../../lib/chime", () => ({ chime: vi.fn() }));

let level1: readonly Card[];
beforeEach(async () => {
  fakeMedia();
  level1 = (await wordsOfLevel(1)).toSorted((a, b) => a.rank - b.rank);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const daysAgo = (days: number) => {
  const day = new Date();
  day.setDate(day.getDate() - days);
  return localDate(day);
};
const put = (id: string, more: object) =>
  shell.server.items(shell.me).set(`word ${id}`, {
    ...blank(id),
    started_at: "2026-03-01T00:00:00+00:00",
    ...more,
  });
const stored = (card: Card) =>
  shell.server.items(shell.me).get(`word ${card.id}`);
const master = (cards: readonly Card[]) => {
  for (const card of cards)
    put(card.id, { interval_days: 30, reps: 1, due_at: "2030-01-01" });
};
const tiles = () =>
  within(screen.getByRole("group", { name: "Words" })).getAllByRole("button");
const written = (tile: HTMLElement) =>
  tile.querySelector('[lang="zh-CN"]')?.textContent ?? "";
const openKnown = async (level = 1) => {
  await open(level, "/vocabulary/known");
  await screen.findByRole("group", { name: "Words" });
};
const shownAre = (cards: readonly Card[]) => {
  expect(tiles().map(written)).toEqual(cards.map((card) => card.word));
};
const press = async (name: string | RegExp, counted: string) => {
  click(name);
  await screen.findByText(counted);
};

test("no meaning shows before a word is tapped, and a second tap takes it back", async () => {
  await openKnown();
  expect(screen.getByText("1–10 of 300")).toBeInTheDocument();
  shownAre(level1.slice(0, 10));
  const [first] = tiles() as [HTMLElement];
  const card = level1[0] as Card;
  expect(first.textContent).toBe(card.word + card.pinyin);
  expect(screen.getByText("10 will count as mastered")).toBeInTheDocument();
  fireEvent.click(first);
  expect(first).toHaveAttribute("aria-pressed", "true");
  expect(first).toHaveTextContent(card.gloss);
  expect(first).toHaveTextContent("not known");
  expect(screen.getByText("9 will count as mastered")).toBeInTheDocument();
  // The second click of a double tap takes nothing back.
  fireEvent.click(first, { detail: 2 });
  expect(first).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(first);
  expect(first.textContent).toBe(card.word + card.pinyin);
});

test("at HSK 3 a word has no pinyin", async () => {
  await openKnown(3);
  const [first] = tiles() as [HTMLElement];
  expect(first.textContent).toBe(written(first));
});

test("a screen is stored at the next, and Undo takes back the last alone", async () => {
  await openKnown();
  fireEvent.click(tiles()[0] as HTMLElement);
  await press("Next 10", "11–20 of 300");
  shownAre(level1.slice(10, 20));
  // Kept on the device: nothing is stored until the next is confirmed.
  expect(shell.server.items(shell.me).size).toBe(0);
  await press("Next 10", "21–30 of 300");
  await vi.waitFor(() => {
    expect(shell.server.items(shell.me).size).toBe(9);
  });
  await press("Undo last 10", "11–20 of 300");
  shownAre(level1.slice(10, 20));
  expect(screen.queryByRole("button", { name: /Undo/ })).toBeNull();
  expect(shell.server.items(shell.me).size).toBe(9);
});

test("Undo gives the tapped words back as they were", async () => {
  await openKnown();
  fireEvent.click(tiles()[3] as HTMLElement);
  await press("Next 10", "11–20 of 300");
  await press("Undo last 10", "1–10 of 300");
  expect(tiles()[3]).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText("9 will count as mastered")).toBeInTheDocument();
});

test("leaving stores what was confirmed and goes on at the next word", async () => {
  await openKnown();
  fireEvent.click(tiles()[0] as HTMLElement);
  await press("Next 10", "11–20 of 300");
  // Tapped on the screen and not confirmed: not kept.
  fireEvent.click(tiles()[0] as HTMLElement);
  click("Back to Vocabulary");
  await screen.findByRole("tablist");
  await vi.waitFor(() => {
    expect(shell.server.items(shell.me).size).toBe(9);
  });
  expect(stored(level1[0] as Card)).toBeUndefined();
  expect(stored(level1[1] as Card)?.interval_days).toBeGreaterThanOrEqual(21);
  cleanup();
  await openKnown();
  shownAre(level1.slice(10, 20));
  expect(tiles()[0]).toHaveAttribute("aria-pressed", "false");
});

test("the last screen reads Finish and says what came of it", async () => {
  master(level1.slice(12));
  await openKnown();
  fireEvent.click(tiles()[0] as HTMLElement);
  await press("Next 10", "11–12 of 12");
  fireEvent.click(tiles()[0] as HTMLElement);
  click("Finish");
  expect(
    await screen.findByRole("heading", { level: 1, name: "All checked" }),
  ).toBeInTheDocument();
  expect(screen.getByText("12 / 12")).toBeInTheDocument();
  const end = screen.getByRole("button", { name: "Done" }).closest("div")
    ?.parentElement as HTMLElement;
  expect(end).toHaveTextContent("10 more words mastered.");
  expect(end).toHaveTextContent("2 stay new.");
  expect(end).toHaveTextContent(
    "Each of the 10 comes back once in Review, in 3 to 9 weeks.",
  );
  // The last screen counts before it is stored.
  expect(screen.getByText("298 / 300 mastered")).toBeInTheDocument();
  await press("Undo last 2", "11–12 of 12");
  click("Finish");
  await screen.findByRole("heading", { level: 1, name: "All checked" });
  click("Done");
  await screen.findByRole("tablist");
  await vi.waitFor(() => {
    expect(stored(level1[11] as Card)).toBeDefined();
  });
  // Every word of the level has been started or asked: the row is gone.
  expect(screen.queryByRole("link", { name: /Words I know/ })).toBeNull();
});

test("marking words as known reaches 90 %, and Ready shows once", async () => {
  master(level1.slice(0, 260));
  // HSK 2 is still locked.
  await open(1, "/vocabulary", undefined, 1);
  await screen.findByText("260 / 300 mastered");
  expect(screen.queryByText("Ready for the mock")).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: /Words I know/ }));
  await screen.findByRole("group", { name: "Words" });
  await press("Next 10", "11–20 of 40");
  click("Back to Vocabulary");
  expect(await screen.findByText("Ready for the mock")).toBeInTheDocument();
  expect(screen.getByText(/270 of 300 HSK 1 words/)).toHaveTextContent(
    "You have mastered 270 of 300 HSK 1 words. Passing the full mock opens HSK 2.",
  );
  // Focused as by a keyboard, which a click here does not do.
  screen.getByRole("button", { name: "Not now" }).focus();
  click("Not now");
  // Not left on the page's body, with the button gone.
  expect(document.activeElement).toBe(
    screen.getByRole("heading", { level: 1 }),
  );
  await vi.waitFor(() => {
    expect(screen.queryByText("Ready for the mock")).toBeNull();
  });
  cleanup();
  await open(1, "/vocabulary", undefined, 1);
  await screen.findByText("270 / 300 mastered");
  expect(screen.queryByText("Ready for the mock")).toBeNull();
});

test("no Ready card for a level whose mock is passed", async () => {
  master(level1.slice(0, 270));
  await open(1, "/vocabulary", undefined, 2);
  await screen.findByText("270 / 300 mastered");
  expect(screen.queryByText("Ready for the mock")).toBeNull();
});

test("the word card says how near a word is, and who can give the third day", async () => {
  const card = level1[0] as Card;
  put(card.id, { right_dates: [daysAgo(2)] });
  await open(1, `/vocabulary/learn?word=${encodeURIComponent(card.id)}`);
  expect(await screen.findByText("1 of 3 days right")).toBeInTheDocument();
  expect(
    screen.getByText("2 more days in Pairs, Bubbles or the quiz."),
  ).toBeInTheDocument();
  cleanup();
  put(card.id, { right_dates: [daysAgo(2), daysAgo(1)] });
  await open(1, `/vocabulary/learn?word=${encodeURIComponent(card.id)}`);
  expect(await screen.findByText("2 of 3 days right")).toBeInTheDocument();
  expect(
    screen.getByText("1 more day in Pairs or the quiz."),
  ).toBeInTheDocument();
});

test("Browse shows the dots where it said Learning", async () => {
  const card = level1[0] as Card;
  put(card.id, {
    right_dates: [daysAgo(2), daysAgo(1)],
    due_at: "2030-01-01",
  });
  await open(1, "/vocabulary?tab=browse");
  expect(
    await screen.findByText("Learning, 2 of 3 days right"),
  ).toBeInTheDocument();
  expect(screen.queryByText("Learning")).toBeNull();
});

test("a new word has no marks on its card", async () => {
  await open(1, "/vocabulary/learn?word=%E6%9C%8B%E5%8F%8B%7Cp%C3%A9ngyou");
  await screen.findByRole("heading", { level: 1 });
  expect(heading()).toBe("朋友");
  expect(screen.queryByText(/days right/)).toBeNull();
});

test("on a touch screen two words tapped at once are both taken", async () => {
  await openKnown();
  const [first, second] = tiles() as [HTMLElement, HTMLElement];
  // The guard's clock, so that the taps are as close on any computer.
  const clock = vi.spyOn(performance, "now");
  let at = 1e9;
  const tap = (tile: HTMLElement) => {
    clock.mockReturnValue((at += 100));
    fireEvent.pointerDown(tile, { pointerType: "touch" });
    fireEvent.click(tile, { detail: 1 });
  };
  tap(first);
  tap(second);
  expect(first).toHaveAttribute("aria-pressed", "true");
  expect(second).toHaveAttribute("aria-pressed", "true");
  // The same one again at once is a double tap.
  tap(second);
  expect(second).toHaveAttribute("aria-pressed", "true");
  fireEvent.pointerDown(second, { pointerType: "mouse" });
});

// With no click count, as from a keyboard, the guard takes both.
test("a second press while a screen is being confirmed does nothing", async () => {
  await openKnown();
  const next = screen.getByRole("button", { name: "Next 10" });
  fireEvent.click(next);
  fireEvent.click(next);
  await screen.findByText("11–20 of 300");
  // A second confirming would have stored the first screen by now.
  await new Promise((resolve) => setTimeout(resolve, 200));
  expect(shell.server.items(shell.me).size).toBe(0);
});

test("a double tap on Next 10 confirms one screen", async () => {
  await openKnown();
  await press("Next 10", "11–20 of 300");
  fireEvent.click(screen.getByRole("button", { name: "Next 10" }), {
    detail: 2,
  });
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(screen.getByText("11–20 of 300")).toBeInTheDocument();
});

test("the word card says Mastered", async () => {
  const card = level1[0] as Card;
  master([card]);
  await open(1, `/vocabulary/learn?word=${encodeURIComponent(card.id)}`);
  await screen.findByRole("heading", { level: 1 });
  expect(
    screen.getByText((_, element) => element?.textContent === "✓ Mastered"),
  ).toBeInTheDocument();
});

test("at HSK 3 Ready says nothing of a level to open", async () => {
  master(await wordsOfLevel(3));
  await open(3, "/vocabulary", undefined, 3);
  expect(
    await screen.findByText(/^You have mastered \d+ of \d+ HSK 3 words\.$/),
  ).toBeInTheDocument();
});

test.each([
  ["Start review", true],
  [/^Learn /, false],
])("%s is the quieter button under Ready", async (name, due) => {
  master(level1.slice(0, 270));
  if (due)
    put((level1[280] as Card).id, {
      reps: 1,
      interval_days: 2,
      due_at: "2026-03-02T00:00:00+00:00",
    });
  await open(1, "/vocabulary", undefined, 1);
  const go = await screen.findByRole("button", { name: /^Go to the/ });
  const primary = go.className;
  const other = () => screen.getByRole("button", { name });
  expect(other().className).not.toBe(primary);
  click("Not now");
  await vi.waitFor(() => {
    expect(other().className).toBe(primary);
  });
});

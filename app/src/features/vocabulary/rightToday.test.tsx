// docs/srs.md, Which words a round takes: a word answered right in Bubbles
// today gives way, also where that answer stored no day: the device is then the
// only memory of it.

import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { currentView } from "../../data/learner";
import { gameWords } from "../../lib/games";
import { bubblePool, readBubbles } from "../../lib/gamesBubbles";
import { fakeMedia } from "../../lib/test-media";
import { wordsOfLevel, type Card } from "../../lib/words";
import { blank, cardsByClip, click, lastHeard, open, shell } from "./testing";

let media: ReturnType<typeof fakeMedia>;

beforeEach(() => {
  media = fakeMedia();
  // One number for every draw: the heaviest first, equals in the pool's order.
  vi.spyOn(Math, "random").mockReturnValue(0.5);
});
afterEach(() => {
  vi.restoreAllMocks();
});

const bubbles = () =>
  within(screen.getByRole("group", { name: "Words" })).getAllByRole("button");

// Answers the word that sounds in Bubbles, rightly, and gives it.
async function catchWord(cards: ReadonlyMap<string, Card>) {
  await screen.findByRole("group", { name: "Words" });
  await vi.waitFor(() => {
    expect(bubbles()[0]).toBeEnabled();
  });
  const card = lastHeard(cards, media.played);
  const target = bubbles().find(
    (bubble) =>
      bubble.querySelector('[lang="zh-CN"]')?.textContent === card.word,
  );
  fireEvent.click(target as HTMLElement);
  return card;
}
const next = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Next" }));
};
const go = async (path: string) => {
  await act(async () => {
    history.pushState(null, "", path);
    dispatchEvent(new PopStateEvent("popstate"));
    await Promise.resolve();
  });
};

// A learner of HSK 1 with two right days on the first word of the pool, who
// has just caught it in Bubbles: no third day comes from there.
async function caughtWithTwoDays() {
  const pool = gameWords(await wordsOfLevel(1), 1);
  const word = bubblePool(pool)[0] as Card;
  // Among the first ten of both games' pools, so a weight of 1 would ask it.
  expect(pool.indexOf(word)).toBeLessThan(10);
  shell.server.items(shell.me).set(`word ${word.id}`, {
    ...blank(word.id),
    started_at: "2026-03-01T00:00:00+00:00",
    right_dates: ["2026-03-01", "2026-03-02"],
    due_at: "2126-01-01T00:00:00+00:00",
  });
  const cards = await cardsByClip([1]);
  await open(1, "/vocabulary/games/bubbles");
  while ((await catchWord(cards)).id !== word.id) await next();
  await vi.waitFor(() => {
    expect(readBubbles(currentView().games).seen).toHaveProperty(word.id);
  });
  return { word, pool, cards };
}

test("the next round of Bubbles passes it over", async () => {
  const { word, cards } = await caughtWithTwoDays();
  await go("/vocabulary/games");
  await go("/vocabulary/games/bubbles");
  const asked: string[] = [];
  for (let i = 1; i <= 10; i++) {
    asked.push((await catchWord(cards)).id);
    if (i < 10) await next();
  }
  expect(asked).not.toContain(word.id);
});

test("the next word quiz passes it over", async () => {
  const { word, pool } = await caughtWithTwoDays();
  await go("/vocabulary/quiz");
  await screen.findByText("HSK 1 WORD QUIZ");
  const asked: string[] = [];
  for (let i = 1; i <= 10; i++) {
    const prompt = screen.getByRole("heading", { level: 1 }).textContent;
    const shown = pool.find((w) => w.word === prompt || w.gloss === prompt);
    asked.push((shown as Card).id);
    const [option] = within(
      screen.getByRole("group", { name: "Answer choices" }),
    ).getAllByRole("button");
    fireEvent.click(option as HTMLElement);
    click(i < 10 ? "Next" : /See results/);
  }
  expect(asked).not.toContain(word.id);
});

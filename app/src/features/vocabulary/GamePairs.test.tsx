// The Pairs game (docs/vocabulary.md 5.7), with the real word cards.

import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fakeMedia } from "../../lib/test-media";
import { NEW_PAIRS, readPairs, withPairs } from "../../lib/gamesPairs";
import { wordsOfLevel, type Card } from "../../lib/words";
import { currentLearner, currentView } from "../../data/learner";
import { click, heading, open } from "./testing";

const chime = vi.hoisted(() => vi.fn());
vi.mock("../../lib/chime", () => ({ chime }));

let media: ReturnType<typeof fakeMedia>;
let cards: readonly Card[];

beforeEach(async () => {
  chime.mockClear();
  media = fakeMedia();
  cards = (await Promise.all([1, 2, 3].map(wordsOfLevel))).flat();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const start = async (level = 2) => {
  await open(level, "/vocabulary/games/pairs");
  await screen.findByRole("group", { name: "Words" });
};
const tiles = (group: "Words" | "Meanings") =>
  within(screen.getByRole("group", { name: group })).getAllByRole("button");
const written = (tile: HTMLElement) =>
  tile.querySelector('[lang="zh-CN"]')?.textContent ?? "";
// The meaning tile of a word tile: the one whose gloss is one of its cards'.
function partner(word: HTMLElement) {
  const found = tiles("Meanings").find((tile) =>
    cards.some(
      (card) =>
        card.word === written(word) &&
        card.gloss === tile.querySelector("span:not([lang])")?.textContent,
    ),
  );
  if (!found) throw new Error(`no meaning for ${written(word)}`);
  return found;
}
const left = () =>
  tiles("Words").filter(
    (tile) => tile.getAttribute("aria-disabled") !== "true",
  );
const join = (word: HTMLElement) => {
  const meaning = partner(word);
  fireEvent.click(word);
  fireEvent.click(meaning);
};
// Joins a word with a meaning that is not its own.
const miss = (word: HTMLElement) => {
  const right = partner(word);
  const other = tiles("Meanings").find(
    (tile) => tile !== right && tile.getAttribute("aria-disabled") !== "true",
  );
  fireEvent.click(word);
  fireEvent.click(other as HTMLElement);
};
const joinAll = () => {
  for (const word of left()) join(word);
};
const count = () => screen.getByRole("progressbar").getAttribute("value");
const said = () => screen.getByRole("status").textContent;
const kept = () => readPairs(currentView().games);

test("five words and six meanings, with pinyin up to HSK 2", async () => {
  await start(2);
  expect(tiles("Words")).toHaveLength(5);
  expect(tiles("Meanings")).toHaveLength(6);
  expect(screen.getByText("PAIRS · HSK 2")).toBeInTheDocument();
  expect(heading()).toBe("Pairs, HSK 2: board 1");
  const [first] = tiles("Words");
  const card = cards.find((c) => c.word === written(first as HTMLElement));
  expect(first).toHaveTextContent(card?.pinyin ?? "none");
});

test("at HSK 3 the pinyin shows only once a word is joined", async () => {
  await start(3);
  const [first] = tiles("Words") as [HTMLElement];
  expect(first.textContent).toBe(written(first));
  join(first);
  expect(first.textContent).toContain(", joined");
  expect(first.textContent).not.toBe(`${written(first)}, joined`);
});

test("a right join: both marked, the word heard and counted", async () => {
  await start();
  const [word] = tiles("Words") as [HTMLElement];
  const meaning = partner(word);
  fireEvent.click(meaning);
  expect(meaning).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(word);
  expect(word).toHaveAttribute("aria-disabled", "true");
  expect(meaning).toHaveAttribute("data-state", "right");
  expect(written(meaning)).toBe(written(word));
  expect(said()).toMatch(/: joined\. 1 of 10 joined\.$/);
  expect(count()).toBe("1");
  const sounded = media.played.length;
  expect(sounded).toBeGreaterThan(0);
  // A joined tile plays again, from either side.
  fireEvent.click(meaning);
  await vi.waitFor(() => {
    expect(media.played.length).toBeGreaterThan(sounded);
  });
  await vi.waitFor(() => {
    expect(Object.values(kept().seen)).toEqual([
      expect.objectContaining({ missed: false }),
    ]);
  });
});

test("a choice is dropped by a second tap and moved within a column", async () => {
  await start();
  const [a, b] = tiles("Words") as [HTMLElement, HTMLElement];
  fireEvent.click(a);
  fireEvent.click(b);
  expect(a).toHaveAttribute("aria-pressed", "false");
  expect(b).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(b);
  expect(b).toHaveAttribute("aria-pressed", "false");
});

test("a wrong join is marked until the next tap, and the second shows the pair", async () => {
  await start();
  const [word, other] = tiles("Words") as [HTMLElement, HTMLElement];
  miss(word);
  expect(word).toHaveAttribute("data-state", "wrong");
  expect(said()).toBe("Not a pair");
  expect(count()).toBe("0");
  fireEvent.click(other);
  expect(word).not.toHaveAttribute("data-state");
  expect(said()).toBe("");
  fireEvent.click(other);
  miss(word);
  expect(word).toHaveAttribute("data-state", "shown");
  expect(partner(word)).toHaveAttribute("data-state", "shown");
  expect(said()).toMatch(/^It was: .*: joined\. 1 of 10 joined\.$/);
  expect(count()).toBe("1");
  await vi.waitFor(() => {
    expect(Object.values(kept().seen)).toEqual([
      expect.objectContaining({ missed: true }),
    ]);
  });
});

test("a whole round: two boards, the missed again, and its end", async () => {
  await start();
  const [first] = tiles("Words") as [HTMLElement];
  const missed = written(first);
  miss(first);
  joinAll();
  // The meaning left over steps back.
  expect(
    tiles("Meanings").filter((t) => t.dataset.state === "spare"),
  ).toHaveLength(1);
  // Nothing is chosen once the board is done.
  fireEvent.click(
    tiles("Meanings").find((t) => t.dataset.state === "spare") as HTMLElement,
  );
  expect(screen.queryByRole("button", { pressed: true })).toBeNull();
  click("Next five");
  expect(heading()).toBe("Pairs, HSK 2: board 2");
  joinAll();
  expect(count()).toBe("10");
  click("Next");
  expect(screen.getByText("PAIRS · HSK 2 · AGAIN")).toBeInTheDocument();
  expect(heading()).toBe("Pairs, HSK 2, again: board 3");
  expect(tiles("Words")).toHaveLength(3);
  expect(tiles("Words").map(written)).toContain(missed);
  miss(tiles("Words")[0] as HTMLElement);
  joinAll();
  expect(count()).toBe("10");
  expect(said()).toMatch(/: joined\.$/);
  click("Next");
  expect(heading()).toBe("Round done");
  expect(screen.getAllByRole("listitem")).toHaveLength(10);
  expect(screen.getByText("Next round: new words")).toBeInTheDocument();
  expect(chime).toHaveBeenCalledTimes(1);
  await vi.waitFor(() => {
    expect(kept().levels[2]).toEqual({ step: 1, good: 1 });
  });
  expect(Object.values(kept().seen).filter((s) => s.missed)).toHaveLength(1);
  click("Play again");
  expect(heading()).toBe("Pairs, HSK 2: board 1");
  expect(count()).toBe("0");
});

test("a second good round brings closer words", async () => {
  await open(2);
  await screen.findByRole("tablist");
  await act(async () => {
    const learner = await currentLearner();
    await learner.changeGames(
      withPairs(() => ({ ...NEW_PAIRS, levels: { 2: { step: 1, good: 1 } } })),
    );
  });
  fireEvent.click(screen.getByRole("link", { name: /Games/ }));
  fireEvent.click(await screen.findByRole("link", { name: /^Pairs/ }));
  await screen.findByRole("group", { name: "Words" });
  joinAll();
  click("Next five");
  joinAll();
  click("Next");
  expect(screen.getByText("Next round: closer words")).toBeInTheDocument();
});

test("the second tap of a double tap on Next five chooses nothing", async () => {
  await start();
  joinAll();
  click("Next five");
  const [first] = tiles("Words") as [HTMLElement];
  fireEvent.click(first, { detail: 2 });
  expect(first).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(first, { detail: 1 });
  expect(first).toHaveAttribute("aria-pressed", "true");
});

test("above the levels with words there is no game", async () => {
  await open(4, "/vocabulary/games/pairs");
  await screen.findByRole("tablist");
  expect(location.pathname).toBe("/vocabulary");
});

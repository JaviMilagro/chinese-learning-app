// The Pairs game (docs/vocabulary.md 5.7), with the real word cards.

import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fakeMedia } from "../../lib/test-media";
import { NEW_PAIRS, readPairs, withPairs } from "../../lib/gamesPairs";
import { wordsOfLevel, type Card } from "../../lib/words";
import { gameWords } from "../../lib/games";
import { currentLearner, currentView } from "../../data/learner";
import { blank, click, heading, open, shell } from "./testing";

let media: ReturnType<typeof fakeMedia>;
let cards: readonly Card[];
const chime = vi.hoisted(() => vi.fn());
vi.mock("../../lib/chime", () => ({ chime }));

beforeEach(async () => {
  chime.mockClear();
  media = fakeMedia();
  cards = (await Promise.all([1, 2, 3].map(wordsOfLevel))).flat();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.spyOn(Math, "random").mockRestore();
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
        card.gloss ===
          tile.querySelector("span:not([lang]):not([aria-hidden])")
            ?.textContent,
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
  // One that was not missed, so that a miss counted here would show.
  miss(tiles("Words").find((tile) => written(tile) !== missed) as HTMLElement);
  joinAll();
  expect(count()).toBe("10");
  expect(said()).toMatch(/: joined\.$/);
  click("Next");
  expect(heading()).toBe("Round done");
  expect(screen.getAllByRole("listitem")).toHaveLength(10);
  // The missed word is new and stays so; the other nine have their first day.
  // The answers are stored one after another.
  await vi.waitFor(
    () => {
      expect(screen.getAllByText("1 of 3 days right")).toHaveLength(9);
    },
    { timeout: 10_000 },
  );
  expect(screen.getByText("Missed, 0 of 3 days right")).toBeInTheDocument();
  await vi.waitFor(
    () => {
      expect(shell.server.items(shell.me).size).toBe(9);
    },
    { timeout: 10_000 },
  );
  expect(screen.getByText("Next round: a new mix")).toBeInTheDocument();
  expect(chime).toHaveBeenCalledTimes(1);
  await vi.waitFor(() => {
    expect(kept().levels[2]).toEqual({ step: 1, good: 1 });
  });
  expect(Object.values(kept().seen).filter((s) => s.missed)).toHaveLength(1);
  click("Play again");
  expect(heading()).toBe("Pairs, HSK 2: board 1");
  expect(count()).toBe("0");
});

test("a mastered word says so at the end, and one just missed the cross", async () => {
  for (const { id, level } of cards)
    shell.server.items(shell.me).set(`word ${id}`, {
      ...blank(id),
      level,
      started_at: "2026-03-01T00:00:00+00:00",
      interval_days: 30,
      due_at: "2030-01-01T00:00:00+00:00",
    });
  await start();
  miss(tiles("Words")[0] as HTMLElement);
  joinAll();
  click("Next five");
  joinAll();
  click("Next");
  joinAll();
  click("Next");
  expect(screen.getByText("Missed, 0 of 3 days right")).toBeInTheDocument();
  expect(screen.getAllByText("Mastered")).toHaveLength(9);
});

test("leaving half way through a round keeps what was answered", async () => {
  await start();
  const [word] = tiles("Words") as [HTMLElement];
  join(word);
  // Tapped again, it is heard, and counts once.
  fireEvent.click(word);
  click("Back to Games");
  await vi.waitFor(() => {
    expect(shell.server.items(shell.me).size).toBe(1);
  });
  expect(
    [...shell.server.items(shell.me).values()][0]?.right_dates,
  ).toHaveLength(1);
});

test("a second good round brings closer words", async () => {
  await startWith({ levels: { 1: { step: 1, good: 1 } } });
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

// Ten words of HSK 1 that none of the others can stand in for: no shared
// characters.
const TEN = "书 猫 车 水 钱 茶 狗 米饭 医院 苹果".split(" ");
const COUPLE = ["电话", "电脑"];
const idOf = (written: string) =>
  gameWords(cards, 1).find((card) => card.word === written)?.id ?? "";
// What the device keeps: these words were missed, which makes them the
// heaviest of a learner with no rows.
const missedHere = (words: readonly string[]) =>
  Object.fromEntries(words.map((word) => [idOf(word), { missed: true }]));
// With one number for every draw, the heaviest words come first, equals in the
// order of the list.
const drawInOrder = () => vi.spyOn(Math, "random").mockReturnValue(0.5);
async function startWith(
  memory: Partial<ReturnType<typeof readPairs>>,
  before?: () => void,
) {
  before?.();
  await open(1);
  await screen.findByRole("tablist");
  await act(async () => {
    const learner = await currentLearner();
    await learner.changeGames(withPairs(() => ({ ...NEW_PAIRS, ...memory })));
  });
  // The tabs are drawn before the cards are read, and the link with them.
  fireEvent.click(await screen.findByRole("link", { name: /Games/ }));
  fireEvent.click(await screen.findByRole("link", { name: /^Pairs/ }));
  await screen.findByRole("group", { name: "Words" });
}
const shown = () => tiles("Words").map(written).sort();
const round = () => {
  joinAll();
  click("Next five");
  joinAll();
  click("Next");
};
const bothBoards = () => {
  const first = shown();
  joinAll();
  click("Next five");
  return [...first, ...shown()].sort();
};

// docs/srs.md, Which words a round takes.
test("the words the device remembers as missed are drawn first", async () => {
  drawInOrder();
  await startWith({ seen: missedHere(TEN) });
  expect(bothBoards()).toEqual([...TEN].sort());
});

// Every word of HSK 1 mastered, but these.
const masterAllBut = (words: readonly string[]) => () => {
  for (const card of gameWords(cards, 1))
    if (!words.includes(card.word))
      shell.server.items(shell.me).set(`word ${card.id}`, {
        ...blank(card.id),
        started_at: "2026-01-01T00:00:00+00:00",
        interval_days: 30,
        due_at: "2126-01-01T00:00:00+00:00",
      });
};

test("a mastered word gives way to every other", async () => {
  drawInOrder();
  await startWith({}, masterAllBut(TEN));
  expect(bothBoards()).toEqual([...TEN].sort());
});

// At step 3 the words that look alike are taken from far down the order, where
// the mastered ones wait.
test("the boards of step 3 take no second mastered word", async () => {
  drawInOrder();
  // Ten not mastered, and one of a couple's; the other is mastered, as is all
  // the rest.
  const open_ = [...TEN, "电话"];
  await startWith(
    { seen: missedHere(["电话"]), levels: { 1: { step: 3, good: 0 } } },
    masterAllBut(open_),
  );
  expect(
    bothBoards().filter((word) => !open_.includes(word)).length,
  ).toBeLessThanOrEqual(1);
});

test("the step kept is the step played", async () => {
  // At step 1 two that look alike never share a board; at step 3 they do.
  drawInOrder();
  await startWith({
    seen: missedHere([...COUPLE, ...TEN.slice(0, 8)]),
    levels: { 1: { step: 3, good: 0 } },
  });
  const board = shown();
  joinAll();
  click("Next five");
  const both = [...board, ...shown()];
  expect(COUPLE.filter((w) => both.includes(w))).toEqual(COUPLE);
  expect(COUPLE.every((w) => board.includes(w))).toBe(
    COUPLE.some((w) => board.includes(w)),
  );
});

test("the next round is drawn afresh, with the step just won", async () => {
  // The words not mastered: ten missed, and ten new ones that hold a couple,
  // which step 2 puts together. The couple's first word comes before the others
  // in the order, so that it has room for its partner.
  const later = [...COUPLE, ..."睡 玩 穿 喝 块 坐 晚 边".split(" ")];
  drawInOrder();
  await startWith(
    { seen: missedHere(TEN), levels: { 1: { step: 1, good: 1 } } },
    masterAllBut([...TEN, ...later]),
  );
  joinAll();
  click("Next five");
  joinAll();
  // Stored before the end, as they are by the time a learner taps on.
  await vi.waitFor(
    () => {
      expect(shell.server.items(shell.me).size).toBe(
        gameWords(cards, 1).length - later.length,
      );
    },
    { timeout: 10_000 },
  );
  click("Next");
  click("Play again");
  const boards = [shown()];
  joinAll();
  click("Next five");
  boards.push(shown());
  // Right today, the first ten give way.
  expect(boards.flat().filter((word) => TEN.includes(word))).toEqual([]);
  expect(boards.some((board) => COUPLE.every((w) => board.includes(w)))).toBe(
    true,
  );
});

test("with every word seen, the end still says a new mix", async () => {
  await startWith({
    seen: Object.fromEntries(
      gameWords(cards, 1).map((card) => [card.id, { missed: false }]),
    ),
  });
  round();
  expect(screen.getByText("Next round: a new mix")).toBeInTheDocument();
});

test("a word missed twice counts once", async () => {
  await startWith({ levels: { 1: { step: 1, good: 0 } } });
  const twice = () => {
    const [word] = left() as [HTMLElement];
    miss(word);
    miss(word);
  };
  twice();
  joinAll();
  click("Next five");
  twice();
  joinAll();
  click("Next");
  joinAll();
  click("Next");
  // Eight of ten: a good round.
  await vi.waitFor(() => {
    expect(kept().levels[1]).toEqual({ step: 1, good: 1 });
  });
});

// Records the clips asked for.
function fetches() {
  const asked: string[] = [];
  const real = globalThis.fetch;
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) => {
    if (!url.startsWith("/audio/")) return real(url, init);
    asked.push(url);
    return Promise.resolve(new Response("clip"));
  });
  return asked;
}
const clipsOfShown = () =>
  shown().map(
    (word) => `/audio/${cards.find((c) => c.word === word)?.audio.word ?? ""}`,
  );

test("a round's clips are asked for as it begins", async () => {
  const asked = fetches();
  await startWith({});
  await vi.waitFor(() => {
    expect(asked).toEqual(expect.arrayContaining(clipsOfShown()));
  });
});

// Its clips are fetched as the round before ends, so it must be the one played.
test("the round played next is the one whose clips were fetched", async () => {
  const asked = fetches();
  await startWith({});
  round();
  // Until no more are asked for.
  let before: string[] = [];
  await vi.waitFor(async () => {
    const had = asked.length;
    await new Promise((done) => setTimeout(done, 100));
    expect(asked).toHaveLength(had);
    before = [...asked];
  });
  click("Play again");
  expect(before).toEqual(expect.arrayContaining(clipsOfShown()));
});

const failNext = () => {
  media.play.mockImplementationOnce(() =>
    Promise.reject(new DOMException("none", "NotSupportedError")),
  );
};
const notice = () => screen.getByRole("log");
// Whatever a play has to say has been said.
const settled = () =>
  act(async () => {
    await new Promise((done) => setTimeout(done, 0));
  });

test("a clip that fails with a connection is said so, once", async () => {
  await start();
  const [bad, good] = tiles("Words") as [HTMLElement, HTMLElement];
  failNext();
  join(bad);
  await vi.waitFor(() => {
    expect(notice()).toHaveTextContent("Audio unavailable");
  });
  click("Dismiss notice");
  // A clip that plays says nothing.
  join(good);
  await settled();
  expect(good).toHaveAttribute("data-state", "right");
  expect(notice()).toBeEmptyDOMElement();
  // The bad one, asked for again, fails again.
  failNext();
  fireEvent.click(bad);
  await vi.waitFor(() => {
    expect(notice()).toHaveTextContent("Audio unavailable");
  });
});

test("with no connection only the app's own notice speaks", async () => {
  await start();
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  failNext();
  const [word] = tiles("Words") as [HTMLElement];
  join(word);
  await settled();
  expect(word).toHaveAttribute("data-state", "right");
  expect(notice()).toBeEmptyDOMElement();
});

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
  await startWith({ levels: { 2: { step: 1, good: 1 } } });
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

// Ten words that none of the others can stand in for: no shared characters.
const TEN = "书 猫 车 水 门 手 钱 鱼 茶 狗".split(" ");
// What the device keeps: every word of HSK 2 and under seen, the listed ones
// longest ago and in that order, so that they are the round.
const seenInOrder = (first: readonly string[]) => {
  const pool = gameWords(cards, 2);
  return Object.fromEntries(
    pool.map((card) => {
      const at = first.indexOf(card.word);
      return [card.id, { at: at < 0 ? 1000 : at + 1, missed: false }];
    }),
  );
};
const idOf = (written: string) =>
  gameWords(cards, 2).find((card) => card.word === written)?.id ?? "";
async function startWith(
  memory: Partial<ReturnType<typeof readPairs>>,
  before?: () => void,
) {
  before?.();
  await open(2);
  await screen.findByRole("tablist");
  await act(async () => {
    const learner = await currentLearner();
    await learner.changeGames(withPairs(() => ({ ...NEW_PAIRS, ...memory })));
  });
  fireEvent.click(screen.getByRole("link", { name: /Games/ }));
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

test("the words kept longest ago are the round's", async () => {
  await startWith({ seen: seenInOrder(TEN) });
  const first = shown();
  joinAll();
  click("Next five");
  expect([...first, ...shown()].sort()).toEqual([...TEN].sort());
});

test("a started word comes before those seen longer ago", async () => {
  const seen = {
    ...seenInOrder(TEN),
    [idOf("爸爸")]: { at: 5000, missed: true },
  };
  await startWith({ seen }, () => {
    shell.server.items(shell.me).set(`word ${idOf("爸爸")}`, {
      ...blank(idOf("爸爸")),
      started_at: "2026-01-01T00:00:00+00:00",
      reps: 1,
      interval_days: 1,
      due_at: "2126-01-01T00:00:00+00:00",
    });
  });
  expect(shown()).toContain("爸爸");
});

test("the step kept is the step played", async () => {
  // At step 1 妈妈 cannot stand with 爸爸; at step 3 two alike do.
  const couple = ["电话", "电脑"];
  await startWith({
    seen: seenInOrder([...couple, ...TEN]),
    levels: { 2: { step: 3, good: 0 } },
  });
  const board = shown();
  joinAll();
  click("Next five");
  const both = [...board, ...shown()];
  expect(couple.filter((w) => both.includes(w))).toEqual(couple);
  expect(couple.every((w) => board.includes(w))).toBe(
    couple.some((w) => board.includes(w)),
  );
});

test("the next round is made with the step just won", async () => {
  // The second ten hold a couple, which step 2 puts together.
  const couple = ["电话", "电脑"];
  const later = "米饭 朋友 天气 学校 医院 工作 喜欢 苹果".split(" ");
  await startWith({
    seen: seenInOrder([...TEN, ...couple, ...later]),
    levels: { 2: { step: 1, good: 1 } },
  });
  round();
  click("Play again");
  const boards = [shown()];
  joinAll();
  click("Next five");
  boards.push(shown());
  expect(boards.some((board) => couple.every((w) => board.includes(w)))).toBe(
    true,
  );
});

test.each([
  ["all seen", () => seenInOrder(TEN)],
  [
    "all but the round's own",
    () =>
      Object.fromEntries(
        gameWords(cards, 2)
          .filter((card) => !TEN.includes(card.word))
          .map((card) => [card.id, { at: 1000, missed: false }]),
      ),
  ],
])("with %s, the end says words from a while back", async (_, seen) => {
  await startWith({ seen: seen() });
  round();
  expect(
    screen.getByText("Next round: words from a while back"),
  ).toBeInTheDocument();
});

test("a word missed twice counts once", async () => {
  await startWith({
    seen: seenInOrder(TEN),
    levels: { 2: { step: 1, good: 0 } },
  });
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
    expect(kept().levels[2]).toEqual({ step: 1, good: 1 });
  });
});

test("a round's clips are asked for as it begins", async () => {
  const asked: string[] = [];
  const real = globalThis.fetch;
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) => {
    if (!url.startsWith("/audio/")) return real(url, init);
    asked.push(url);
    return Promise.resolve(new Response("clip"));
  });
  await startWith({ seen: seenInOrder(TEN) });
  const clips = gameWords(cards, 2)
    .filter((card) => TEN.includes(card.word))
    .map((card) => `/audio/${card.audio.word ?? ""}`);
  await vi.waitFor(() => {
    expect(asked).toEqual(expect.arrayContaining(clips));
  });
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

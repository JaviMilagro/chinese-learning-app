// The Bubbles game (docs/vocabulary.md 5.7), with the real word cards.

import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { gameWords } from "../../lib/games";
import { bubblePool, readBubbles, withBubbles } from "../../lib/gamesBubbles";
import { localDate } from "../../lib/srs";
import { fakeMedia } from "../../lib/test-media";
import { wordsOfLevel, type Card } from "../../lib/words";
import { answerWord } from "../../data/functions";
import { currentLearner, currentView } from "../../data/learner";
import { blank, click, heading, lastHeard, open, shell } from "./testing";

let media: ReturnType<typeof fakeMedia>;
let cards: ReadonlyMap<string, Card>;
let reduced = false;
// What watches the pond's size.
let turned: (() => void)[] = [];
const turn = () => {
  act(() => {
    for (const look of turned) look();
  });
};

beforeEach(async () => {
  reduced = false;
  media = fakeMedia();
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduced && query.includes("reduce"),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  // As the game makes its pool: some cards share a recording with another.
  const all = (await Promise.all([1, 2, 3].map(wordsOfLevel))).flat();
  cards = new Map(
    bubblePool(gameWords(all, 3)).map((card) => [card.audio.word ?? "", card]),
  );
  turned = [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(look: () => void) {
        turned.push(look);
      }
      observe() {
        return undefined;
      }
      disconnect() {
        return undefined;
      }
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const bubbles = () =>
  within(screen.getByRole("group", { name: "Words" })).getAllByRole("button");
const group = () => screen.getByRole("group", { name: "Words" });
const sounding = () =>
  vi.waitFor(() => {
    expect(bubbles()[0]).toBeEnabled();
  });
const start = async (level = 2) => {
  await open(level, "/vocabulary/games/bubbles");
  await screen.findByRole("group", { name: "Words" });
  await sounding();
};
// The word being asked, told by the clip that last played.
const asked = () => lastHeard(cards, media.played);
const bubbleOf = (card: Card) => {
  const found = bubbles().find(
    (bubble) =>
      bubble.querySelector('[lang="zh-CN"]')?.textContent === card.word,
  );
  if (!found) throw new Error(`no bubble for ${card.word}`);
  return found;
};
const answer = (right: boolean) => {
  const card = asked();
  const target = bubbleOf(card);
  fireEvent.click(
    right
      ? target
      : (bubbles().find((bubble) => bubble !== target) as HTMLElement),
  );
  return card;
};
const next = async () => {
  const button = await screen.findByRole("button", { name: "Next" });
  await act(async () => {
    fireEvent.click(button);
    await Promise.resolve();
  });
};
const said = () => screen.getByRole("status").textContent;
const kept = () => readBubbles(currentView().games);
const motion = () => group().getAttribute("data-motion");
const speaker = () =>
  screen.getByRole("button", { name: /Hear again|Playing|Tap to|Could not/ });
const clipOver = () => {
  media.end();
};
// jsdom has no AnimationEvent, so React listens under the prefixed name.
const animated = (element: HTMLElement) => {
  fireEvent(element, new Event("webkitAnimationEnd", { bubbles: true }));
};
// From the hub to a round. The tabs are drawn before the cards are read, and
// the Games link with them, so each link is waited for.
async function fromHub() {
  fireEvent.click(await screen.findByRole("link", { name: /Games/ }));
  fireEvent.click(await screen.findByRole("link", { name: /^Bubbles/ }));
  await screen.findByRole("group", { name: "Words" });
}
// Opens the game for a learner who stands at `step`.
async function openAt(step: number, good = 0) {
  await open(2);
  await screen.findByRole("tablist");
  await act(async () => {
    const learner = await currentLearner();
    await learner.changeGames(
      withBubbles((from) => ({ ...from, levels: { 2: { step, good } } })),
    );
  });
  await fromHub();
}
// The clip is refused as `name` says, this once or for good.
const refusal = (name: string) => () =>
  Promise.reject(new DOMException("no sound", name));

test("three bubbles with pinyin, waiting for the word to be over", async () => {
  await start(2);
  expect(bubbles()).toHaveLength(3);
  expect(screen.getByText("BUBBLES · HSK 2")).toBeInTheDocument();
  expect(heading()).toBe("Bubbles, HSK 2: word 1 of 10");
  const card = asked();
  expect(bubbleOf(card)).toHaveTextContent(card.pinyin);
  // The pinyin is no part of a bubble's name.
  expect(bubbleOf(card)).toHaveAccessibleName(card.word);
  expect(motion()).toBe("wait");
  clipOver();
  expect(motion()).toBe("rise");
});

test("at HSK 3 a bubble has no pinyin", async () => {
  await start(3);
  for (const bubble of bubbles())
    expect(bubble.querySelector("small")).toBeNull();
});

test("at the top they leave together, and the word floated away", async () => {
  await start();
  const card = asked();
  clipOver();
  animated(group());
  expect(motion()).toBe("leave");
  animated(group());
  expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
    "It floated away",
  );
  expect(said()).toBe(`It floated away. ${card.pinyin}, ${card.gloss}`);
  expect(screen.getByRole("button", { name: "Next" })).toHaveFocus();
  await vi.waitFor(() => {
    expect(kept().seen[card.id]?.missed).toBe(true);
  });
  click("Keep bubbles still");
  expect(
    await screen.findByRole("button", { name: "Bubbles stay still now" }),
  ).toBeDisabled();
  expect(kept().still).toBe(true);
  await next();
  await sounding();
  clipOver();
  expect(motion()).toBe("still");
});

test("a bubble's own animation does not send them away", async () => {
  await start();
  clipOver();
  animated(bubbles()[0] as HTMLElement);
  expect(motion()).toBe("rise");
});

test("hearing it again brings them back to the bottom", async () => {
  await start();
  clipOver();
  animated(group());
  await act(async () => {
    fireEvent.click(speaker());
    await Promise.resolve();
  });
  expect(motion()).toBe("wait");
  clipOver();
  expect(motion()).toBe("rise");
});

test("with no room to rise they rest", async () => {
  await start();
  clipOver();
  expect(group()).toHaveAttribute("data-low");
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(500);
  fireEvent.click(speaker());
  clipOver();
  clipOver();
  expect(group()).not.toHaveAttribute("data-low");
  expect(group().style.getPropertyValue("--rise")).toBe("500px");
});

test("Still is kept on the device, and Float starts them again", async () => {
  await start();
  clipOver();
  click("Still");
  await vi.waitFor(() => {
    expect(motion()).toBe("still");
  });
  expect(kept().still).toBe(true);
  click("Float");
  await vi.waitFor(() => {
    expect(motion()).toBe("rise");
  });
});

test("with less motion asked for they rest, with no switch", async () => {
  reduced = true;
  await start();
  clipOver();
  expect(motion()).toBe("still");
  expect(screen.queryByRole("group", { name: "Bubbles" })).toBeNull();
});

test("the keyboard's focus and a hidden page stop them", async () => {
  await start();
  clipOver();
  const [first] = bubbles() as [HTMLElement];
  const matches = vi.spyOn(first, "matches").mockReturnValue(false);
  fireEvent.focus(first);
  expect(group()).not.toHaveAttribute("data-paused");
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(group()).toHaveAttribute("data-paused");
  hidden.mockReturnValue(false);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  matches.mockReturnValue(true);
  fireEvent.focus(first);
  expect(group()).toHaveAttribute("data-paused");
});

test("a right bubble pops, the card comes and the word sounds again", async () => {
  await start();
  const sounded = media.played.length;
  const card = answer(true);
  expect(media.played.length).toBeGreaterThan(sounded);
  expect(bubbleOf(card)).toHaveAttribute("data-state", "pop");
  expect(said()).toBe(`Correct. ${card.pinyin}, ${card.gloss}`);
  // One answer only, and it floats away no more.
  fireEvent.click(
    bubbles().find((bubble) => bubble !== bubbleOf(card)) as HTMLElement,
  );
  animated(group());
  animated(group());
  expect(await screen.findByRole("heading", { level: 2 })).toHaveTextContent(
    "Correct",
  );
  await vi.waitFor(() => {
    expect(kept().seen[card.id]?.missed).toBe(false);
  });
});

test("a right tap while they rise leaves them where they are", async () => {
  await start();
  clipOver();
  expect(group()).not.toHaveAttribute("data-answered");
  answer(true);
  expect(motion()).toBe("rise");
  expect(group()).toHaveAttribute("data-answered");
});

test("a word that was cut off does not send them up", async () => {
  await start();
  media.interrupt();
  expect(motion()).toBe("wait");
  expect(bubbles()[0]).toBeEnabled();
});

test("a failed Hear again says so, and they stay", async () => {
  await start();
  clipOver();
  media.play.mockImplementationOnce(refusal("NotSupportedError"));
  await act(async () => {
    fireEvent.click(speaker());
    await Promise.resolve();
  });
  expect(speaker()).toHaveTextContent("Could not play. Tap to try again");
  expect(said()).toBe("The word could not be played");
  expect(motion()).toBe("wait");
  expect(bubbles()[0]).toBeEnabled();
  expect(screen.queryByRole("button", { name: "Skip this word" })).toBeNull();
});

test("a pond of another height is measured again, from the foot", async () => {
  const height = vi
    .spyOn(HTMLElement.prototype, "clientHeight", "get")
    .mockReturnValue(500);
  await start();
  clipOver();
  animated(group());
  expect(motion()).toBe("leave");
  // Of the same height, nothing changes.
  turn();
  expect(motion()).toBe("leave");
  height.mockReturnValue(30);
  turn();
  expect(motion()).toBe("rise");
  expect(group()).toHaveAttribute("data-low");
  expect(group().style.animation).toBe("");
  // Once answered they are left where they are.
  answer(true);
  height.mockReturnValue(500);
  turn();
  expect(group()).toHaveAttribute("data-low");
});

test("the room to rise is what the pond's padding leaves", async () => {
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(500);
  await start();
  const pond = group().parentElement as HTMLElement;
  pond.style.padding = "16px 8px";
  clipOver();
  expect(group().style.getPropertyValue("--rise")).toBe("468px");
});

test.each([
  [1, "12s"],
  [2, "10s"],
  [3, "8s"],
])("at step %i they take %s to float up", async (step, time) => {
  await openAt(step);
  expect(group().style.getPropertyValue("--time")).toBe(time);
});

test("a wrong one shows both and plays both", async () => {
  await start();
  const card = answer(false);
  expect(screen.getByText("✕ You picked")).toBeInTheDocument();
  expect(screen.getByText("✓ It was")).toBeInTheDocument();
  expect(said()).toMatch(new RegExp(`^Not this one\\. You picked .*, it was `));
  clipOver();
  await vi.waitFor(() => {
    expect(asked()).toBe(card);
  });
  const sounded = media.played.length;
  click("Hear both");
  clipOver();
  await vi.waitFor(() => {
    expect(media.played.length).toBe(sounded + 2);
  });
});

test("a whole round, the missed word again and still", async () => {
  vi.spyOn(globalThis, "fetch");
  await start();
  const missed = answer(false);
  await next();
  for (let i = 1; i < 10; i++) {
    await sounding();
    answer(true);
    await next();
  }
  await sounding();
  expect(screen.getByText("BUBBLES · HSK 2 · AGAIN")).toBeInTheDocument();
  expect(asked()).toBe(missed);
  expect(motion()).toBe("still");
  expect(screen.queryByRole("group", { name: "Bubbles" })).toBeNull();
  answer(false);
  await next();
  expect(heading()).toBe("Round done");
  expect(screen.getAllByRole("listitem")).toHaveLength(10);
  // The missed word is new and stays so; the other nine have their first day.
  expect(screen.getAllByText("1 of 3 days right")).toHaveLength(9);
  expect(screen.getByText("Missed, 0 of 3 days right")).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(shell.server.items(shell.me).size).toBe(9);
  });
  expect(
    screen.getByText("Right on 3 different days = mastered."),
  ).toBeInTheDocument();
  expect(screen.getByText("0 / 197 mastered")).toBeInTheDocument();
  expect(screen.getByText("Next round: a new mix")).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(kept().levels[2]).toEqual({ step: 1, good: 1 });
  });
  const fetched = vi.mocked(globalThis.fetch).mock.calls;
  const before = fetched.map(([url]) => url);
  await act(async () => {
    click("Play again");
    await Promise.resolve();
  });
  await sounding();
  expect(heading()).toBe("Bubbles, HSK 2: word 1 of 10");
  // The round played is the one whose clips were fetched as the last one ended.
  expect(before).toContain(`/audio/${String(asked().audio.word)}`);
});

// Every word of HSK 2 and under with these right days.
async function underWay(rightDays: readonly number[]) {
  const dates = rightDays.map((ago) => {
    const day = new Date();
    day.setDate(day.getDate() - ago);
    return localDate(day);
  });
  const all = (await Promise.all([1, 2].map(wordsOfLevel))).flat();
  for (const { id, level } of all)
    shell.server.items(shell.me).set(`word ${id}`, {
      ...blank(id),
      level,
      started_at: "2026-03-01T00:00:00+00:00",
      right_dates: dates,
      due_at: "2030-01-01T00:00:00+00:00",
    });
}
const dated = () =>
  [...shell.server.items(shell.me).values()].map(
    (row) => row.right_dates?.length ?? 0,
  );

// The third day is named only when both are behind.
test.each([
  [
    [3, 2],
    "Right on 3 different days = mastered, the 3rd in Pairs or the quiz.",
  ],
  [[1, 0], "Right on 3 different days = mastered."],
])(
  "two days right %j stay two in Bubbles",
  async (ago, rule) => {
    await underWay(ago);
    await start();
    for (let i = 0; i < 10; i++) {
      await sounding();
      answer(true);
      await next();
    }
    expect(screen.getAllByText("2 of 3 days right")).toHaveLength(10);
    expect(screen.getByText(rule)).toBeInTheDocument();
    expect(new Set(dated())).toEqual(new Set([2]));
  },
  20_000,
);

test("a word that floated away is neither right nor missed", async () => {
  await underWay([2]);
  await start();
  clipOver();
  animated(group());
  animated(group());
  expect(said()).toMatch(/^It floated away/);
  // Time enough for a write to have been sent.
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(shell.server.calls.filter((c) => c.method === "POST")).toEqual([]);
});

test("a second good round brings closer sounds, and four bubbles", async () => {
  await openAt(2, 1);
  for (let i = 0; i < 10; i++) {
    await sounding();
    expect(bubbles()).toHaveLength(4);
    answer(true);
    await next();
  }
  expect(screen.getByText("Next round: closer sounds")).toBeInTheDocument();
}, 20_000);

test("where a tap is wanted first, the speaker asks for it", async () => {
  media.play.mockImplementationOnce(refusal("NotAllowedError"));
  await open(2, "/vocabulary/games/bubbles");
  await screen.findByRole("group", { name: "Words" });
  await vi.waitFor(() => {
    expect(speaker()).toHaveTextContent("Tap to hear");
  });
  expect(bubbles()[0]).toBeDisabled();
  fireEvent.click(speaker());
  await sounding();
});

test("a word that cannot be heard is passed over, never judged", async () => {
  media.play.mockImplementationOnce(refusal("NotSupportedError"));
  // One more good round would move the step.
  await openAt(1, 1);
  await screen.findByRole("button", { name: "Skip this word" });
  expect(speaker()).toHaveTextContent("Could not play. Tap to try again");
  expect(said()).toBe("The word could not be played");
  expect(bubbles()[0]).toBeDisabled();
  await act(async () => {
    click("Skip this word");
    await Promise.resolve();
  });
  await sounding();
  expect(heading()).toBe("Bubbles, HSK 2: word 2 of 10");
  for (let i = 1; i < 10; i++) {
    await sounding();
    answer(true);
    await next();
  }
  expect(screen.getAllByRole("listitem")).toHaveLength(9);
  // What the next round saves is stored after anything this one saved.
  await act(async () => {
    click("Play again");
    await Promise.resolve();
  });
  await sounding();
  answer(true);
  await vi.waitFor(() => {
    expect(Object.keys(kept().seen).length).toBeGreaterThan(9);
  });
  expect(kept().levels).toEqual({ 2: { step: 1, good: 1 } });
}, 20_000);

test("offline with no word on the device there is nothing to play", async () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  await open(2, "/vocabulary/games/bubbles");
  expect(
    await screen.findByText("Connect once to get the sounds."),
  ).toBeInTheDocument();
});

// With no connection, and these clips on the device.
const offlineWith = (clips: readonly string[]) => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  const there = new Set(clips.map((clip) => `/audio/${clip}`));
  vi.stubGlobal("caches", {
    match: (url: string) =>
      Promise.resolve(there.has(url) ? new Response() : undefined),
  });
};
const clipsOf = (level: number) =>
  [...cards.values()]
    .filter((card) => card.level === level && card.say === null)
    .map((card) => card.audio.word ?? "");

test("offline only the words on the device float", async () => {
  const onDevice = new Set(clipsOf(1).slice(0, 8));
  offlineWith([...onDevice]);
  await open(2, "/vocabulary/games/bubbles");
  await screen.findByRole("group", { name: "Words" });
  await sounding();
  for (const bubble of bubbles()) {
    const shown = bubble.querySelector('[lang="zh-CN"]')?.textContent;
    expect([...onDevice].some((clip) => cards.get(clip)?.word === shown)).toBe(
      true,
    );
  }
});

// At step 1 neither of two that sound alike can be the other's wrong one.
test("offline with nothing to tell a word from, there is nothing to play", async () => {
  offlineWith(
    [...cards.values()]
      .filter((card) => card.word === "四" || card.word === "是")
      .map((card) => card.audio.word ?? ""),
  );
  await open(2, "/vocabulary/games/bubbles");
  expect(
    await screen.findByText("Connect once to get the sounds."),
  ).toBeInTheDocument();
});

// docs/srs.md, Which words a round takes: the device is the only memory of a
// miss on a new word.
test("a new word the device remembers as missed is drawn first", async () => {
  const pool = bubblePool(gameWords(await wordsOfLevel(1), 1));
  const late = pool[50] as Card;
  // One number for every draw: the heaviest first, equals in the pool's order.
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  await open(1);
  await screen.findByRole("tablist");
  await act(() => answerWord(late, false, "quiz"));
  await fromHub();
  const heard: string[] = [];
  for (let i = 1; i <= 10; i++) {
    await sounding();
    heard.push(answer(true).word);
    if (i < 10) await next();
  }
  expect(heard).toContain(late.word);
});

// The Bubbles game (docs/vocabulary.md 5.7), with the real word cards.

import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readBubbles, withBubbles } from "../../lib/gamesBubbles";
import { fakeMedia } from "../../lib/test-media";
import type { Card } from "../../lib/words";
import { currentLearner, currentView } from "../../data/learner";
import { cardsByClip, click, heading, lastHeard, open } from "./testing";

let media: ReturnType<typeof fakeMedia>;
let cards: ReadonlyMap<string, Card>;
let reduced = false;

beforeEach(async () => {
  reduced = false;
  media = fakeMedia();
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduced && query.includes("reduce"),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  cards = await cardsByClip([1, 2, 3]);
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
    screen.getByRole("button", { name: "Bubbles stay still now" }),
  ).toBeDisabled();
  await vi.waitFor(() => {
    expect(kept().still).toBe(true);
  });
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
  fireEvent.click(bubbles()[0] as HTMLElement);
  animated(group());
  animated(group());
  expect(await screen.findByRole("heading", { level: 2 })).toHaveTextContent(
    "Correct",
  );
  await vi.waitFor(() => {
    expect(kept().seen[card.id]?.missed).toBe(false);
  });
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
  expect(screen.getByText("Next round: new words")).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(kept().levels[2]).toEqual({ step: 1, good: 1 });
  });
  await act(async () => {
    click("Play again");
    await Promise.resolve();
  });
  await sounding();
  expect(heading()).toBe("Bubbles, HSK 2: word 1 of 10");
});

test("a second good round brings closer sounds, and four bubbles", async () => {
  await open(2);
  await screen.findByRole("tablist");
  await act(async () => {
    const learner = await currentLearner();
    await learner.changeGames(
      withBubbles((from) => ({ ...from, levels: { 2: { step: 2, good: 1 } } })),
    );
  });
  fireEvent.click(screen.getByRole("link", { name: /Games/ }));
  fireEvent.click(await screen.findByRole("link", { name: /^Bubbles/ }));
  await screen.findByRole("group", { name: "Words" });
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
  await open(2, "/vocabulary/games/bubbles");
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
  await vi.waitFor(() => {
    expect(Object.keys(kept().seen)).toHaveLength(9);
  });
  expect(kept().levels).toEqual({});
}, 20_000);

test("offline with no word on the device there is nothing to play", async () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  await open(2, "/vocabulary/games/bubbles");
  expect(
    await screen.findByText("Connect once to get the sounds."),
  ).toBeInTheDocument();
});

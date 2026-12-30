// The Tones game (docs/vocabulary.md 5.7), with the made-up list of e2e/games.

import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import list from "../../../e2e/games/tones.json";
import { fakeMedia } from "../../lib/test-media";
import { pairIndex } from "../../lib/games";
import {
  NEW_TONES,
  readTones,
  withTones,
  type ToneMemory,
} from "../../lib/tones";
import { wordsOfLevel, type Card } from "../../lib/words";
import { currentLearner, currentView } from "../../data/learner";
import { blank, click, heading, open, shell } from "./testing";

const chime = vi.hoisted(() => vi.fn());
vi.mock("../../lib/chime", () => ({ chime }));

let media: ReturnType<typeof fakeMedia>;
let cards: ReadonlyMap<string, Card>;

beforeEach(async () => {
  chime.mockClear();
  media = fakeMedia();
  cards = new Map(
    [...(await wordsOfLevel(1)), ...(await wordsOfLevel(2))].map((card) => [
      card.audio.word ?? "",
      card,
    ]),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
});

// The word's clip starts a moment after its screen is there, and only then is
// there an answer to give.
const sounding = () =>
  vi.waitFor(() => {
    expect(tones().getByRole("button", { name: /^Tone 1,/ })).toBeEnabled();
  });
const start = async () => {
  await open(2, "/vocabulary/games/tones");
  await screen.findByRole("button", { name: "Play" });
  await sounding();
};
// The word being asked, told by the clip that last played.
function asked() {
  const card = cards.get(media.played.at(-1) ?? "");
  if (!card) throw new Error(`no clip of a word: ${String(media.played)}`);
  const entry = list.find(({ wordId }) => wordId === card.id);
  if (!entry) throw new Error(`not in the list: ${card.id}`);
  return { card, tones: entry.tones };
}
const tones = () => within(screen.getByRole("group", { name: "Tones" }));
const pick = (tone: number) => {
  fireEvent.click(
    tones().getByRole("button", { name: new RegExp(`^Tone ${String(tone)},`) }),
  );
};
const answer = (right: boolean) => {
  const word = asked();
  for (const tone of word.tones) pick(right ? tone : (tone % 4) + 1);
  return word;
};
// On to the next word, and until its clip has begun to sound.
const next = () =>
  act(async () => {
    click("Next");
    await Promise.resolve();
  });
const count = () => screen.getByRole("progressbar").getAttribute("value");
const said = () => screen.getByRole("status").textContent;
const kept = () => readTones(currentView().games);

test("nothing of the word is on the page before the answer", async () => {
  await start();
  const { card } = asked();
  expect(document.body.innerHTML).not.toContain(card.word);
  expect(document.body.innerHTML).not.toContain(card.pinyin);
  expect(screen.getByText("TONES · HSK 2")).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
});

test("a right answer shows the word and sounds it again", async () => {
  await start();
  const sounded = media.played.length;
  const { card } = answer(true);
  expect(said()).toMatch(/^Correct, /);
  expect(screen.getByText(card.gloss)).toBeInTheDocument();
  expect(media.played).toHaveLength(sounded + 1);
  expect(screen.getByRole("button", { name: "Next" })).toHaveFocus();
  await vi.waitFor(() => {
    expect(kept().seen[card.id]?.missed).toBe(false);
  });
});

test("a whole round: a miss comes back once, then the end", async () => {
  await start();
  const first = answer(false);
  expect(said()).toMatch(/^Not right\. You picked /);
  await next();
  for (let i = 1; i < 10; i++) {
    await screen.findByRole("group", { name: "Tones" });
    answer(true);
    await next();
  }
  await screen.findByText("TONES · HSK 2 · AGAIN");
  expect(count()).toBe("10");
  expect(asked().card).toBe(first.card);
  answer(true);
  const fetched = vi.spyOn(globalThis, "fetch");
  await next();
  // The next round's clips are asked for while the end is read.
  await vi.waitFor(() => {
    const urls = fetched.mock.calls.map(([url]) => url as string);
    expect(urls.some((url) => url.startsWith("/audio/"))).toBe(true);
  });
  expect(screen.getByRole("heading", { name: "Round done" })).toHaveFocus();
  expect(
    within(screen.getByRole("list", { name: "This round" })).getAllByRole(
      "listitem",
    ),
  ).toHaveLength(10);
  // One miss: no pair counts yet, so two syllables are next.
  expect(screen.getByText("Next round: two syllables")).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(kept().step).toBe(3);
  });
  // The retry did not count.
  expect(kept().seen[first.card.id]?.missed).toBe(true);
  click("Play again");
  await screen.findByRole("group", { name: "Your answer" });
  // Its clip may come a moment after it: until then the last one is heard.
  await vi.waitFor(() => {
    expect(asked().card.word).toHaveLength(2);
  });
});

test("two syllables: two places, and the first can be changed", async () => {
  await start();
  for (let i = 0; i < 10; i++) {
    await screen.findByRole("group", { name: "Tones" });
    answer(true);
    await next();
  }
  click("Play again");
  await screen.findByRole("group", { name: "Your answer" });
  await sounding();
  const word = await vi.waitFor(() => {
    const found = asked();
    expect(found.tones).toHaveLength(2);
    return found;
  });
  pick(((word.tones[0] ?? 0) % 4) + 1);
  expect(said()).toBe("1 of 2 picked");
  click(/^Sound 1: tone \d, take back$/);
  expect(screen.getByRole("button", { name: "Sound 1: empty" })).toBeDisabled();
  for (const tone of word.tones) pick(tone);
  expect(said()).toMatch(/^Correct, .* tones$/);
});

// Only these have one in the made-up list, with the tone each is mistaken for.
const PARTNERS: Record<string, number> = {
  "买|mǎi": 4,
  "卖|mài": 3,
  "学|xué": 3,
  "雪|xuě": 2,
  "十|shí": 4,
  "是|shì": 2,
};

// A round that takes the words with a partner: all others count as seen.
async function startWithPartners() {
  const seen = Object.fromEntries(
    list
      .filter(({ wordId }) => !(wordId in PARTNERS))
      .map(({ wordId }) => [wordId, { at: 1, missed: false }]),
  );
  await openWith(2, { seen });
  await toTones();
  // Right answers until one with a partner comes.
  while (!(asked().card.id in PARTNERS)) {
    answer(true);
    await next();
  }
  return asked().card;
}

test("a miss with a partner sounds both, one after the other", async () => {
  const card = await startWithPartners();
  const sounded = media.played.length;
  pick(PARTNERS[card.id] ?? 0);
  expect(media.played).toHaveLength(sounded + 1);
  expect(media.played.at(-1)).not.toBe(card.audio.word);
  media.end();
  await vi.waitFor(() => {
    expect(media.played.at(-1)).toBe(card.audio.word);
  });
  click("Hear both");
  expect(media.played.at(-1)).not.toBe(card.audio.word);
});

test("where the browser refuses the second clip, the screen offers a tap", async () => {
  const card = await startWithPartners();
  pick(PARTNERS[card.id] ?? 0);
  media.play.mockImplementationOnce(() =>
    Promise.reject(new DOMException("no tap", "NotAllowedError")),
  );
  media.end();
  await screen.findByText("Tap a speaker to hear.");
  click("Hear both");
  expect(screen.queryByText("Tap a speaker to hear.")).toBeNull();
});

test("with no connection and no sound on the device, it says so", async () => {
  await open(2);
  await screen.findByRole("link", { name: /Games/ });
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  act(() => {
    dispatchEvent(new Event("offline"));
  });
  fireEvent.click(screen.getByRole("link", { name: /Games/ }));
  fireEvent.click(await screen.findByRole("link", { name: /^Tones/ }));
  expect(
    await screen.findByText("Connect once to get the sounds."),
  ).toBeInTheDocument();
});

test("Today leads to Games, and Games to Tones", async () => {
  await open(2);
  fireEvent.click(
    await screen.findByRole("link", {
      name: "Games Sentences · Tones · Pairs",
    }),
  );
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Games");
  click("Back to Vocabulary");
  await screen.findByRole("link", { name: "Games Sentences · Tones · Pairs" });
});

// Keeps `memory` on the device before the game is opened from Today.
async function openWith(level: number, memory: Partial<ToneMemory>) {
  await open(level);
  await screen.findByRole("link", { name: /Games/ });
  await act(async () => {
    const learner = await currentLearner();
    await learner.changeGames(withTones((old) => ({ ...old, ...memory })));
  });
}
async function toTones() {
  fireEvent.click(screen.getByRole("link", { name: /Games/ }));
  fireEvent.click(screen.getByRole("link", { name: /^Tones/ }));
  await screen.findByRole("button", { name: "Play" });
  await sounding();
}
// Answers a whole round right, and gives the ids of its words.
async function rightRound() {
  const ids: string[] = [];
  for (let i = 0; i < 10; i++) {
    ids.push(answer(true).card.id);
    await next();
  }
  return ids;
}

test("a pair missed in a round does not fade, the others do", async () => {
  await openWith(2, { pairs: [3, 3, 3, 3, 3, 3] });
  await toTones();
  const { tones } = answer(false);
  const [tone = 0] = tones;
  const missed = pairIndex(tone, (tone % 4) + 1);
  await next();
  for (let i = 1; i < 11; i++) {
    answer(true);
    await next();
  }
  await vi.waitFor(() => {
    expect(kept().pairs).toEqual(
      [0, 1, 2, 3, 4, 5].map((i) => (i === missed ? 4 : 2)),
    );
  });
});

test("a round ends with the chime, once", async () => {
  await start();
  expect(chime).not.toHaveBeenCalled();
  await rightRound();
  expect(heading()).toBe("Round done");
  expect(chime).toHaveBeenCalledTimes(1);
});

test("the focus goes to the label of each new word", async () => {
  await start();
  answer(true);
  await next();
  expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
});

test("the second click of a double tap on Next does not skip", async () => {
  await start();
  answer(true);
  await next();
  answer(true);
  const on = screen.getByRole("button", { name: "Next" });
  fireEvent.click(on, { detail: 2 });
  expect(count()).toBe("2");
  expect(on).toBeInTheDocument();
});

test("words under way are asked first", async () => {
  const under = ["天|tiān", "吃|chī", "水|shuǐ", "去|qù", "车|chē"].concat([
    "钱|qián",
    "坐|zuò",
    "做|zuò",
    "学|xué",
    "雪|xuě",
  ]);
  for (const id of under)
    shell.server.items(shell.me).set(`word ${id}`, {
      ...blank(id),
      started_at: "2026-01-01T00:00:00+00:00",
      reps: 1,
      interval_days: 1,
      due_at: "2126-01-01T00:00:00+00:00",
    });
  await open(1, "/vocabulary/games/tones");
  await screen.findByRole("button", { name: "Play" });
  await sounding();
  expect((await rightRound()).sort()).toEqual(under.sort());
});

test("a round fetches the partners of its words too", async () => {
  // 买 is the only word not seen, and 卖, its partner, the last one to be taken.
  const seen = Object.fromEntries(
    list
      .filter(({ wordId }) => wordId !== "买|mǎi")
      .map(({ wordId }) => [
        wordId,
        { at: wordId === "卖|mài" ? 100 : 1, missed: false },
      ]),
  );
  await openWith(2, { seen });
  const fetched = vi.spyOn(globalThis, "fetch");
  await toTones();
  const partner = [...cards.values()].find((card) => card.id === "卖|mài");
  await vi.waitFor(() => {
    expect(fetched.mock.calls.map(([url]) => url)).toContain(
      `/audio/${String(partner?.audio.word)}`,
    );
  });
  expect(await rightRound()).not.toContain("卖|mài");
});

test("a clip that cannot be played is passed over", async () => {
  const card = await startWithPartners();
  const sounded = media.played.length;
  media.play.mockImplementationOnce(() =>
    Promise.reject(new DOMException("no file", "NotSupportedError")),
  );
  // The partner's clip is asked for first, and fails: the word's own follows.
  pick(PARTNERS[card.id] ?? 0);
  await vi.waitFor(() => {
    expect(media.played.slice(sounded)).toEqual([card.audio.word]);
  });
});

test("a round made ahead is made again with no connection", async () => {
  await start();
  await rightRound();
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  click("Play again");
  expect(
    await screen.findByText("Connect once to get the sounds."),
  ).toBeInTheDocument();
});

// No clip can be played, whatever the device says of its connection.
const noClips = () =>
  media.play.mockImplementation(() =>
    Promise.reject(new DOMException("no file", "NotSupportedError")),
  );
const lost = () =>
  screen.findByRole("button", { name: "Play (could not play)" });
const toneButtons = () => tones().getAllByRole("button");

test("a word not heard shows it on the speaker and cannot be answered", async () => {
  noClips();
  await open(2, "/vocabulary/games/tones");
  const speaker = await lost();
  expect(screen.getByText("Could not play. Tap to try again")).toBeVisible();
  // The crossed speaker.
  expect(speaker.querySelector("path")?.getAttribute("d")).toContain("6 6");
  for (const tone of toneButtons()) expect(tone).toBeDisabled();
  // Tapped, it tries again: heard now, it can be answered.
  media.play.mockImplementation(function (this: HTMLMediaElement) {
    return Promise.resolve();
  });
  await act(async () => {
    fireEvent.click(speaker);
    await Promise.resolve();
  });
  await sounding();
  expect(screen.queryByRole("button", { name: /Skip/ })).toBeNull();
  expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
});

// The third word to the last, each answered right.
const lastEight = async () => {
  for (let i = 2; i < 10; i++) {
    await sounding();
    answer(true);
    await next();
  }
};

test("a skipped word leaves no trace", async () => {
  await start();
  const fine = media.play.getMockImplementation();
  answer(true);
  noClips();
  await next();
  await lost();
  await act(async () => {
    click("Skip this word");
    await Promise.resolve();
  });
  expect(count()).toBe("3");
  media.play.mockImplementation(fine as never);
  await act(async () => {
    click(/^Play/);
    await Promise.resolve();
  });
  await lastEight();
  expect(heading()).toBe("Round done");
  expect(
    within(screen.getByRole("list", { name: "This round" })).getAllByRole(
      "listitem",
    ),
  ).toHaveLength(9);
  await vi.waitFor(() => {
    expect(Object.keys(kept().seen)).toHaveLength(9);
  });
  expect(Object.values(kept().seen).every((s) => !s.missed)).toBe(true);
});

test("with no word answered the end has no score, only the way out", async () => {
  noClips();
  await open(2, "/vocabulary/games/tones");
  for (let i = 0; i < 10; i++) {
    await lost();
    await act(async () => {
      click("Skip this word");
      await Promise.resolve();
    });
  }
  expect(
    screen.getByText("Connect once to get the sounds."),
  ).toBeInTheDocument();
  expect(screen.queryByRole("list", { name: "This round" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Play again" })).toBeNull();
  expect(chime).not.toHaveBeenCalled();
  expect(kept()).toEqual(NEW_TONES);
  click("Done");
  expect(heading()).toBe("Games");
});

test("a double tap answers no word it has just brought up", async () => {
  await start();
  answer(true);
  await next();
  const [first] = toneButtons();
  fireEvent.click(first as HTMLElement, { detail: 2 });
  expect(said()).toBe("");
});

test("a double tap on the last Next leaves the end to be read", async () => {
  await start();
  await rightRound();
  fireEvent.click(screen.getByRole("button", { name: "Done" }), { detail: 2 });
  expect(heading()).toBe("Round done");
});

test("a clip lost after the answer shows on its button", async () => {
  await start();
  noClips();
  await act(async () => {
    answer(true);
    await Promise.resolve();
  });
  expect(
    screen.getByRole("button", { name: /\(could not play\)$/ }),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Next" })).toBeInTheDocument();
});

// WebKit may count every tap of a finger as the first: the time tells them.
test("two taps of a finger, 150 ms apart, do not go through", async () => {
  // Later than any click of the tests before.
  let now = 1e9;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const tap = (name: string | RegExp, after: number) => {
    now += after;
    return act(async () => {
      const button = screen.getByRole("button", { name });
      fireEvent.pointerDown(button, { pointerType: "touch" });
      fireEvent.click(button, { detail: 1 });
      await Promise.resolve();
    });
  };
  const right = () => new RegExp(`^Tone ${String(asked().tones[0])},`);
  await start();
  await tap(right(), 1000);
  // "Next" has only just come.
  await tap("Next", 150);
  expect(count()).toBe("1");
  await tap("Next", 400);
  expect(count()).toBe("2");
  // Nor are the next word's tones answered.
  await sounding();
  await tap(right(), 150);
  expect(said()).toBe("");
  await tap(right(), 400);
  expect(said()).toMatch(/^Correct/);
  // The keyboard's clicks are never held back.
  click("Next");
  expect(count()).toBe("3");
});

test("with a word passed over the step stays and no pair fades", async () => {
  const pairs = [3, 3, 3, 3, 3, 3];
  await openWith(2, { pairs });
  await toTones();
  const fine = media.play.getMockImplementation();
  answer(true);
  noClips();
  await next();
  await lost();
  media.play.mockImplementation(fine as never);
  await act(async () => {
    click("Skip this word");
    await Promise.resolve();
  });
  await lastEight();
  expect(heading()).toBe("Round done");
  expect(screen.getByText("Next round: one syllable")).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(Object.keys(kept().seen)).toHaveLength(9);
  });
  expect(kept()).toMatchObject({ step: 1, pairs });
});

test("a retry passed over still counts as answered", async () => {
  await start();
  const missed = answer(false).card;
  await next();
  for (let i = 1; i < 10; i++) {
    await sounding();
    answer(true);
    if (i < 9) await next();
  }
  const fine = media.play.getMockImplementation();
  noClips();
  await next();
  await lost();
  media.play.mockImplementation(fine as never);
  click("Skip this word");
  expect(heading()).toBe("Round done");
  const round = screen.getByRole("list", { name: "This round" });
  expect(within(round).getAllByRole("listitem")).toHaveLength(10);
  expect(within(round).getByText(missed.word)).toBeInTheDocument();
});

test("a clip that breaks as it sounds is told as not played", async () => {
  await start();
  media.fail();
  expect(await lost()).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Skip this word" }),
  ).toBeInTheDocument();
});

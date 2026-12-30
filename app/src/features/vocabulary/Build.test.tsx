// The game Build the sentence (docs/vocabulary.md 5.7), with the made-up
// sentences of e2e/games.

import { act, fireEvent, screen, within } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  expect,
  onTestFinished,
  test,
  vi,
} from "vitest";
import hsk1 from "../../../e2e/games/sentences/hsk1.json";
import hsk2 from "../../../e2e/games/sentences/hsk2.json";
import hsk3 from "../../../e2e/games/sentences/hsk3.json";
import { currentLearner, currentView } from "../../data/learner";
import { readBuild, withBuild } from "../../lib/sentences";
import { fakeMedia } from "../../lib/test-media";
import { fingerTap } from "../../lib/test-touch";
import { click, heading, open } from "./testing";

let media: ReturnType<typeof fakeMedia>;
beforeEach(() => {
  media = fakeMedia();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const ALL = [...hsk1, ...hsk2, ...hsk3];
const group = (name: string) => screen.getByRole("group", { name });
const words = () => within(group("Words"));
const placed = () => within(group("Your sentence"));
const start = async (level = 2) => {
  await open(level, "/vocabulary/games/sentences");
  await screen.findByRole("group", { name: "Words" });
};
// The sentence being asked, told by its English.
function asked() {
  const found = ALL.find((s) => screen.queryByText(s.english));
  if (!found) throw new Error("no sentence on the page");
  return found;
}
const hanzi = (sentence: (typeof ALL)[number], i: number) =>
  sentence.tiles[i]?.hanzi ?? "";
const name = (text: string) => new RegExp(`^${text}$`);
const tap = (text: string) => {
  fireEvent.click(words().getByRole("button", { name: name(text) }));
};
// Places every tile, in a right order or in a wrong one.
function answer(right: boolean) {
  const sentence = asked();
  const [main = []] = sentence.orders;
  const order = right ? main : [...main].reverse();
  for (const i of order) tap(hanzi(sentence, i));
  click("Check");
  return sentence;
}
const said = () => screen.getByRole("status").textContent;
const kept = () => readBuild(currentView().games);

test("a tile is placed and taken back, and its place shows nothing", async () => {
  await start();
  const sentence = asked();
  const [a, b] = [hanzi(sentence, 0), hanzi(sentence, 1)];
  expect(screen.getByText("BUILD · HSK 2")).toBeInTheDocument();
  expect(heading()).toBe("Build the sentence, HSK 2: sentence 1 of 10");
  expect(screen.getByRole("button", { name: "Check" })).toBeDisabled();
  tap(a);
  expect(said()).toBe(`1 of ${String(sentence.tiles.length)} placed`);
  expect(words().queryByRole("button", { name: name(a) })).toBeNull();
  // The tile's place keeps its size; neither line of it is seen.
  const place = words().getByText(a).parentElement;
  expect(place).toHaveAttribute("aria-hidden", "true");
  expect(place?.className).toContain("place");
  expect(place?.children).toHaveLength(2);
  tap(b);
  fireEvent.click(placed().getByRole("button", { name: name(a) }));
  expect(words().getByRole("button", { name: name(a) })).toHaveFocus();
  expect(group("Your sentence").firstElementChild?.className).toContain("gap");
  // The next tile fills the gap.
  tap(a);
  expect(
    placed()
      .getAllByRole("button")
      .map((tile) => tile.firstElementChild?.textContent),
  ).toEqual([a, b]);
  // Taken back from the end, no gap is left.
  fireEvent.click(placed().getByRole("button", { name: name(b) }));
  fireEvent.click(placed().getByRole("button", { name: name(a) }));
  expect(group("Your sentence")).toBeEmptyDOMElement();
  expect(said()).toBe(`0 of ${String(sentence.tiles.length)} placed`);
});

test("with every tile placed, Check takes the focus and turns on", async () => {
  await start();
  const sentence = asked();
  for (let i = 0; i < sentence.tiles.length; i++) tap(hanzi(sentence, i));
  expect(screen.getByRole("button", { name: "Check" })).toHaveFocus();
  expect(screen.getByRole("button", { name: "Check" })).toBeEnabled();
});

test("a right order is said so, shown by its pattern and heard", async () => {
  await start();
  const sentence = answer(true);
  expect(said()).toMatch(/^Correct: /);
  expect(screen.getByText("✓ Correct")).toBeInTheDocument();
  expect(screen.getByRole("list", { name: "Pattern" }).children).toHaveLength(
    sentence.tiles.length,
  );
  expect(screen.getByRole("button", { name: "Next" })).toHaveFocus();
  if (sentence.audio) expect(media.played).toEqual([sentence.audio]);
  await vi.waitFor(() => {
    expect(kept().seen[sentence.id]?.missed).toBe(false);
  });
});

test("a wrong order is shown beside the right one, unheard", async () => {
  await start();
  const sentence = answer(false);
  expect(said()).toMatch(/^Not this order\. Say it like this: /);
  expect(screen.getByText("✕ Not this order")).toBeInTheDocument();
  expect(screen.getByText("Say it like this")).toBeInTheDocument();
  expect(media.played).toEqual([]);
  await vi.waitFor(() => {
    expect(kept().seen[sentence.id]?.missed).toBe(true);
  });
});

test("a whole round: a miss comes back once, then the end", async () => {
  await start();
  const first = answer(false);
  click("Next");
  for (let i = 1; i < 10; i++) {
    answer(true);
    click("Next");
  }
  expect(screen.getByText("BUILD · HSK 2 · AGAIN")).toBeInTheDocument();
  expect(screen.getByRole("progressbar")).toHaveAttribute("value", "10");
  expect(asked()).toBe(first);
  answer(false);
  click("Next");
  expect(heading()).toBe("Round done");
  expect(
    screen.getByRole("list", { name: "This round" }).children,
  ).toHaveLength(10);
  expect(screen.getByText("Next round: new sentences")).toBeInTheDocument();
  click("Play again");
  expect(screen.getByRole("group", { name: "Words" })).toBeInTheDocument();
  expect(heading()).toBe("Build the sentence, HSK 2: sentence 1 of 10");
  click("Back to Games");
  expect(await screen.findByRole("link", { name: /^Tones/ })).toBeVisible();
});

test("HSK 1 has pinyin under its tiles", async () => {
  await start(1);
  const sentence = asked();
  expect(words().getByText(sentence.tiles[0]?.pinyin ?? "")).toBeVisible();
});

test("HSK 3 has none until the answer is checked", async () => {
  await start(3);
  const sentence = asked();
  const sounds = sentence.tiles[0]?.pinyin ?? "";
  expect(screen.queryByText(sounds)).toBeNull();
  answer(true);
  expect(screen.getByText(sounds)).toBeInTheDocument();
});

test("the Games screen leads to the game", async () => {
  await open(2, "/vocabulary/games");
  fireEvent.click(
    await screen.findByRole("link", { name: /^Build the sentence/ }),
  );
  expect(await screen.findByText("BUILD · HSK 2")).toBeInTheDocument();
});

// Gives the sentence on the page an order that people say but is not the usual
// one, for this test.
function spoken() {
  const sentence: { orders: number[][]; spoken: number[][] } = asked();
  const order = [...(sentence.orders[0] ?? [])].reverse();
  sentence.spoken = [order];
  onTestFinished(() => {
    sentence.spoken = [];
  });
  return order;
}

test("a spoken order counts, and the usual one is shown", async () => {
  await start();
  const sentence = asked();
  for (const i of spoken()) tap(hanzi(sentence, i));
  click("Check");
  expect(said()).toMatch(/^You may hear this\. The usual order: /);
  expect(
    screen.getByRole("heading", {
      name: "You may hear this. The usual order:",
    }),
  ).toBeInTheDocument();
  expect(screen.queryByText(/Correct|Not this order|Also right/)).toBeNull();
  const usual = (sentence.orders[0] ?? []).map((i) => hanzi(sentence, i));
  expect(
    within(screen.getByRole("list", { name: "Pattern" }))
      .getAllByRole("listitem")
      .map((part) => part.children[1]?.textContent),
  ).toEqual(usual);
  expect(media.played).toEqual([]);
  await vi.waitFor(() => {
    expect(kept().seen[sentence.id]?.missed).toBe(false);
  });
});

test("a recording that cannot be played shows it on Listen", async () => {
  media.play.mockImplementation(() =>
    Promise.reject(new DOMException("no file", "NotSupportedError")),
  );
  await start(1);
  for (let i = 0; i < 10 && !asked().audio; i++) {
    answer(true);
    click("Next");
  }
  expect(asked().audio).toBeTruthy();
  answer(true);
  expect(
    await screen.findByRole("button", {
      name: /^Listen: .*\(could not play\)$/,
    }),
  ).toBeInTheDocument();
});

test("the focus goes to the label of each new sentence", async () => {
  await start();
  answer(true);
  click("Next");
  expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
});

test("a double tap on Next neither skips nor places a tile", async () => {
  await start();
  answer(true);
  click("Next");
  const [first] = words().getAllByRole("button");
  fireEvent.click(first as HTMLElement, { detail: 2 });
  expect(placed().queryByRole("button")).toBeNull();
  // Once a tile is placed, the next may be tapped at once.
  fireEvent.click(first as HTMLElement, { detail: 1 });
  const [second] = words().getAllByRole("button");
  fireEvent.click(second as HTMLElement, { detail: 2 });
  expect(placed().getAllByRole("button")).toHaveLength(2);
  for (const tile of words().queryAllByRole("button")) fireEvent.click(tile);
  click("Check");
  fireEvent.click(screen.getByRole("button", { name: "Next" }), { detail: 2 });
  expect(screen.getByRole("progressbar")).toHaveAttribute("value", "2");
});

// The longer sentences come at a higher step.
async function startAt(level: number, step: number) {
  await open(level);
  await screen.findByRole("link", { name: /Games/ });
  await act(async () => {
    const learner = await currentLearner();
    await learner.changeGames(
      withBuild((old) => ({ ...old, levels: { [level]: { step, good: 0 } } })),
    );
  });
  fireEvent.click(screen.getByRole("link", { name: /Games/ }));
  fireEvent.click(
    await screen.findByRole("link", { name: /^Build the sentence/ }),
  );
  await screen.findByRole("group", { name: "Words" });
}

test("a bad round from a higher step shortens the sentences", async () => {
  await startAt(2, 3);
  while (screen.queryByRole("group", { name: "Words" })) {
    answer(false);
    click("Next");
  }
  expect(screen.getByText("Next round: shorter sentences")).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(kept().levels[2]).toEqual({ step: 2, good: 0 });
  });
});

// The first sentence with a recording, answered right.
async function toRecording() {
  await start(1);
  for (let i = 0; i < 10 && !asked().audio; i++) {
    answer(true);
    click("Next");
  }
  return answer(true);
}

test("a recording that plays on its own says so, and a tap stops it", async () => {
  await toRecording();
  const played = media.played.length;
  const listening = screen.getByRole("button", { name: /^Playing…: / });
  fireEvent.click(listening);
  expect(listening).toHaveAccessibleName(/^Listen: /);
  expect(media.paused).toBe(true);
  expect(media.played).toHaveLength(played);
});

test("the Chinese in the lines of an answer is marked as Chinese", async () => {
  // The highest step of HSK 3 asks five: among them one whose why-line has
  // Chinese in it, and some with another order.
  await startAt(3, 6);
  let other = false;
  let why = false;
  for (let i = 0; i < 5; i++) {
    answer(true);
    const lines = [
      ...screen.queryAllByText(/^(Also right|Recorded as):/),
      ...document.querySelectorAll("p[class*=why]"),
    ];
    for (const line of lines) {
      const marked = [...line.querySelectorAll('[lang="zh-CN"]')]
        .map((part) => part.textContent)
        .join("");
      const chinese = (line.textContent.match(/\p{Script=Han}/gu) ?? []).join(
        "",
      );
      expect(marked.replace(/[^\p{Script=Han}]/gu, "")).toBe(chinese);
    }
    other ||= lines.some((l) =>
      /^(Also right|Recorded as):/.test(l.textContent),
    );
    why ||= lines.some(
      (l) =>
        l.matches("p[class*=why]") && /\p{Script=Han}/u.test(l.textContent),
    );
    click("Next");
  }
  expect({ other, why }).toEqual({ other: true, why: true });
});

test("a browser that wants a tap first leaves the recording on Listen", async () => {
  media.play.mockImplementation(() =>
    Promise.reject(new DOMException("not yet", "NotAllowedError")),
  );
  await toRecording();
  // Until the refusal has been heard.
  await act(() => new Promise((done) => setTimeout(done)));
  expect(media.play).toHaveBeenCalled();
  expect(
    screen.getByRole("button", { name: /^Listen: / }),
  ).not.toHaveAccessibleName(/could not play/);
});

test("a finger's tap just after Next places no tile", async () => {
  await start();
  answer(true);
  fingerTap(screen.getByRole("button", { name: "Next" }), 2_000_000);
  const [first] = words().getAllByRole("button");
  fingerTap(first as HTMLElement, 2_000_150);
  expect(placed().queryByRole("button")).toBeNull();
  fingerTap(first as HTMLElement, 2_000_600);
  expect(placed().getAllByRole("button")).toHaveLength(1);
});

test("the box for the sentence keeps room for its longest arrangement", async () => {
  // jsdom lays nothing out: 100 px of box, and tiles of 60 by 40, one a row.
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(100);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
    width: 60,
    height: 40,
    left: 0,
    top: 0,
  } as DOMRect);
  await start();
  const rows = asked().tiles.length;
  expect(group("Your sentence").style.getPropertyValue("--room")).toBe(
    `${String(rows * 40)}px`,
  );
});

test("the room is measured again when a word changes size", async () => {
  const watched: Element[] = [];
  let changed: () => void = () => undefined;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(measure: () => void) {
        changed = measure;
        watched.length = 0;
      }
      observe(element: Element) {
        watched.push(element);
      }
      disconnect = () => undefined;
    },
  );
  let height = 40;
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(100);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    () => ({ width: 60, height, left: 0, top: 0 }) as DOMRect,
  );
  await start();
  // The words as they stand now: a placed one has left another element.
  const all = () => [group("Words"), ...group("Words").children];
  expect(watched).toEqual(all());
  tap(hanzi(asked(), 0));
  expect(watched).toEqual(all());
  height = 50;
  act(changed);
  expect(group("Your sentence").style.getPropertyValue("--room")).toBe(
    `${String(asked().tiles.length * 50)}px`,
  );
});

test("a finger's double tap takes back one tile, and the next tap counts", async () => {
  await start();
  const sentence = asked();
  const [a, b] = [hanzi(sentence, 0), hanzi(sentence, 1)];
  tap(a);
  tap(b);
  const back = (text: string) =>
    placed().getByRole("button", { name: name(text) });
  fingerTap(back(a), 1_000_000);
  fingerTap(back(b), 1_000_150);
  expect(placed().getAllByRole("button")).toHaveLength(1);
  fingerTap(back(b), 1_000_600);
  expect(placed().queryByRole("button")).toBeNull();
  // The sentence is empty again, but no longer untouched.
  fingerTap(words().getByRole("button", { name: name(b) }), 1_000_800);
  expect(placed().getAllByRole("button")).toHaveLength(1);
});

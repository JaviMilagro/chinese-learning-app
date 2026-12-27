// The Quick Quiz: docs/test-me.md §1 and §5.6.

import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import * as data from "../../data/functions";
import * as audio from "../../lib/audio";
import * as words_ from "../../lib/words";
import * as files from "./quizFile";
import { button, click, open, shell } from "./testing";

const GAP = "hsk1-qq-measure-book";
const ORDER = "hsk1-qq-order-mother";
const HEARD = "hsk1-qq-reply-time";
const TEXT = "hsk1-qq-text-sister";

const quiz = (...ids: string[]) => `/test/quiz?level=1&q=${ids.join(",")}`;
const answers = () => screen.getByRole("group", { name: "Answer choices" });
const option = (name: RegExp) =>
  within(answers()).getByRole("button", { name });
const heading = () => screen.findByRole("heading", { level: 1 });
const main = () => document.body.textContent;

// The screen takes the focus once it is up. A tap before that, which only a
// test is quick enough for, would have the focus taken back from it.
const arrived = async () => {
  const title = await heading();
  await vi.waitFor(() => {
    expect(title).toHaveFocus();
  });
  return title;
};

test("a listening question has both speeds, and its words come after", async () => {
  const ahead = vi.spyOn(audio, "prefetchClips");
  await open(1, quiz(GAP, HEARD));
  await heading();
  // The whole session's clips, from the start.
  await vi.waitFor(() => {
    expect(ahead.mock.calls[0]?.[0].filter(Boolean)).toHaveLength(1);
  });
  fireEvent.click(option(/本/));
  await click("Next question");
  await button("Listen: the recording");
  await button("0.75× Slow: the recording");
  expect(main()).not.toContain("现在几点");
  await click("I didn’t catch it — show explanation");
  expect(main()).toContain("现在几点");
  expect(main()).toContain("xiànzài jǐ diǎn");
});

// The words in the sentence, without their pinyin.
const words = () =>
  [
    ...screen
      .getByRole("group", { name: "Your sentence" })
      .querySelectorAll("[lang='zh-CN']"),
  ].map((word) => word.textContent);

const tap = async (word: string) => {
  const pool = await screen.findByRole("group", { name: "Words" });
  fireEvent.click(within(pool).getByRole("button", { name: new RegExp(word) }));
};

test("tiles are checked once all are placed, and can be taken back", async () => {
  await open(1, quiz(ORDER));
  await tap("想");
  expect(await button("Check word order")).toBeDisabled();
  await click("Remove 想");
  await tap("想");
  await click("Clear");
  expect(screen.queryByRole("button", { name: /^Remove/ })).toBeNull();
  await tap("我妈妈");
  // A second tap on a placed tile adds nothing.
  await tap("我妈妈");
  expect(screen.getAllByRole("button", { name: /^Remove/ })).toHaveLength(1);
  await tap("想");
  await tap("去医院");
  await click("Check word order");
  expect(
    screen.getByText("Correct", { selector: "section span" }),
  ).toBeVisible();
  expect(main()).not.toContain("Correct order:");
});

test("a wrong order shows the right one", async () => {
  await open(1, quiz(ORDER));
  await tap("想");
  await tap("我妈妈");
  await tap("去医院");
  await click("Check word order");
  expect(main()).toContain("Correct order: 我妈妈想去医院");
  expect(main()).toContain("想 (xiǎng) comes before the verb");
});

test("a reload goes on where it was", async () => {
  await open(1, quiz(GAP, TEXT));
  await heading();
  fireEvent.click(option(/口/));
  // As the browser gives the entry back to a fresh page.
  const path = `${location.pathname}${location.search}`;
  const state: unknown = history.state;
  cleanup();
  await open(1, path, state);
  await heading();
  expect(option(/口/)).toHaveAttribute("aria-pressed", "true");
  expect(main()).toContain("counts family members, not books");
});

test("the next question is read out, from the top of the screen", async () => {
  const top = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  await open(1, quiz(GAP, TEXT));
  await arrived();
  fireEvent.click(option(/本/));
  await click("Next question");
  await vi.waitFor(() => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
  });
  expect(screen.getByText("2 / 2")).toBeInTheDocument();
  expect(top).toHaveBeenCalledWith(0, 0);
});

test("a checked order is still there after a reload", async () => {
  await open(1, quiz(ORDER));
  await tap("想");
  await tap("我妈妈");
  await tap("去医院");
  await click("Check word order");
  const path = `${location.pathname}${location.search}`;
  const state: unknown = history.state;
  cleanup();
  await open(1, path, state);
  await heading();
  expect(words()).toEqual(["想", "我妈妈", "去医院"]);
  expect(main()).toContain("Correct order: 我妈妈想去医院");
});

// The first question answered and gone past: a shape that is read.
const KEPT = { id: "a", passed: [GAP], answers: { [GAP]: "A" } };
const reloadedWith = async (usr: unknown) => {
  await open(1, quiz(GAP, TEXT), { usr, key: "k", idx: 0 });
  await heading();
};

test("the progress an entry keeps is read", async () => {
  await reloadedWith(KEPT);
  expect(screen.getByText("2 / 2")).toBeInTheDocument();
});

test.each([
  ["of the version before", { id: "a", at: 1, answers: ["A"] }],
  ["that is a text", "rubbish"],
  ["without a name", { ...KEPT, id: 1 }],
  ["without the questions gone past", { ...KEPT, passed: 1 }],
  ["with a question that is no id", { ...KEPT, passed: [GAP, 1] }],
  ["without answers", { ...KEPT, answers: null }],
  ["with answers that are a text", { ...KEPT, answers: "A" }],
  ["with answers in a list", { ...KEPT, answers: ["A"] }],
  ["with an answer of no kind", { ...KEPT, answers: { [GAP]: {} } }],
  ["with tiles that are no places", { ...KEPT, answers: { [GAP]: ["A"] } }],
])("progress %s counts as none", async (_, usr) => {
  await reloadedWith(usr);
  expect(screen.getByText("1 / 2")).toBeInTheDocument();
  fireEvent.click(option(/本/));
  await click("Next question");
  expect(screen.getByText("2 / 2")).toBeInTheDocument();
});

test.each([
  ["a question that does not exist", "/test/quiz?level=1&q=hsk1-qq-gone"],
  ["no questions", "/test/quiz?level=1"],
  [
    "one question of two gone",
    "/test/quiz?level=1&q=hsk1-qq-measure-book,hsk1-qq-gone",
  ],
  ["a level without questions", "/test/quiz?level=2&q=hsk1-qq-measure-book"],
  ["a level that is locked", "/test/quiz?level=4&q=hsk1-qq-measure-book"],
])("an address with %s leads to the hub", async (_, path) => {
  await open(1, path);
  expect(await screen.findByRole("tablist")).toBeInTheDocument();
  expect(location.pathname).toBe("/test");
});

test("a question named twice is asked once", async () => {
  await open(1, quiz(GAP, GAP));
  await heading();
  expect(screen.getByText("1 / 1")).toBeInTheDocument();
});

test("a locked level’s quiz leads to the hub, though it has questions", async () => {
  const file = await files.quizOfLevel(1);
  vi.spyOn(files, "quizOfLevel").mockResolvedValue(file);
  await open(1, `/test/quiz?level=4&q=${GAP}`);
  expect(await screen.findByRole("tablist")).toBeInTheDocument();
});

test("the second tap of a double tap places, takes back and checks nothing", async () => {
  await open(1, quiz(ORDER));
  const pool = await screen.findByRole("group", { name: "Words" });
  const word = within(pool).getByRole("button", { name: /想/ });
  fireEvent.click(word, { detail: 2 });
  expect(screen.queryByRole("button", { name: /^Remove/ })).toBeNull();
  await tap("想");
  fireEvent.click(await button("Remove 想"), { detail: 2 });
  await button("Remove 想");
  await tap("我妈妈");
  await tap("去医院");
  fireEvent.click(await button("Check word order"), { detail: 2 });
  expect(main()).not.toContain("Correct order:");
});

test("not sure of an order shows the sentence, not what was begun", async () => {
  await open(1, quiz(ORDER));
  await tap("想");
  await click("I’m not sure — show explanation");
  expect(screen.queryByRole("button", { name: /^Remove/ })).toBeNull();
  expect(screen.getByText("No answer")).toBeInTheDocument();
  expect(main()).toContain("Correct order: 我妈妈想去医院");
});

test("the next order starts with an empty sentence", async () => {
  const file = await files.quizOfLevel(1);
  const orders = file?.items.filter((item) => item.prompt.tiles).slice(0, 2);
  const [first, second] = orders ?? [];
  await open(1, quiz(first?.itemId ?? "", second?.itemId ?? ""));
  const pool = await screen.findByRole("group", { name: "Words" });
  fireEvent.click(within(pool).getAllByRole("button")[0] ?? pool);
  await click("I’m not sure — show explanation");
  await click("Next question");
  expect(screen.getByText("2 / 2")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Remove/ })).toBeNull();
});

test("a question with no screen yet leads to the hub", async () => {
  const file = await files.quizOfLevel(1);
  vi.spyOn(files, "quizOfLevel").mockResolvedValue({
    stimuli: [],
    items: (file?.items ?? []).map((item) =>
      item.itemId === GAP ? { ...item, options: [] } : item,
    ),
  });
  await open(1, quiz(GAP));
  expect(await screen.findByRole("tablist")).toBeInTheDocument();
});

const focused = () => document.activeElement;
const inPool = (word: string) =>
  within(screen.getByRole("group", { name: "Words" })).getByRole("button", {
    name: new RegExp(word),
  });

// The order question, ready for a tap, and its three words as offered.
const offered = async () => {
  await open(1, quiz(ORDER));
  await arrived();
  const pool = await screen.findByRole("group", { name: "Words" });
  return { pool, tiles: within(pool).getAllByRole("button") };
};

test("the focus stays with the words as they move, and then goes on", async () => {
  const { pool, tiles } = await offered();
  const sentence = screen.getByRole("group", { name: "Your sentence" });
  // The last tile first: the next free one is then the first.
  fireEvent.click(tiles.at(-1) ?? pool);
  await vi.waitFor(() => {
    expect(focused()).toBe(tiles[0]);
  });
  const name = sentence.querySelector("[lang='zh-CN']")?.textContent ?? "";
  await click(`Remove ${name}`);
  await vi.waitFor(() => {
    expect(focused()).toBe(tiles.at(-1));
  });
  await tap("想");
  await click("Clear");
  await vi.waitFor(() => {
    expect(focused()).toBe(tiles[0]);
  });
  await tap("想");
  await tap("我妈妈");
  await tap("去医院");
  await vi.waitFor(() => {
    expect(focused()).toBe(sentence);
  });
  const check = await button("Check word order");
  check.focus();
  fireEvent.click(check);
  await vi.waitFor(async () => {
    expect(focused()).toBe(await button("See results"));
  });
});

test("the next word after one in the middle is the one after it", async () => {
  const { pool, tiles } = await offered();
  fireEvent.click(tiles[1] ?? pool);
  await vi.waitFor(() => {
    expect(focused()).toBe(tiles[2]);
  });
});

test("a placed word is out of the words, and a checked order stays", async () => {
  await open(1, quiz(ORDER));
  await tap("想");
  expect(inPool("想")).toHaveAttribute("aria-disabled", "true");
  expect(inPool("去医院")).toHaveAttribute("aria-disabled", "false");
  await tap("我妈妈");
  await tap("去医院");
  await click("Check word order");
  const sentence = screen.getByRole("group", { name: "Your sentence" });
  expect(within(sentence).queryAllByRole("button")).toEqual([]);
  fireEvent.click(within(sentence).getByText("想"));
  expect(words()).toEqual(["想", "我妈妈", "去医院"]);
});

test.each([
  ["a right order", ["我妈妈", "想", "去医院"], "#157A62", "Correct"],
  [
    "a wrong one",
    ["想", "我妈妈", "去医院"],
    "#C43E3E",
    "Not right. The answer is 我妈妈想去医院",
  ],
])("the box is marked after %s", async (_, order, edge, said) => {
  await open(1, quiz(ORDER));
  for (const word of order) await tap(word);
  const sentence = screen.getByRole("group", { name: "Your sentence" });
  expect(sentence).not.toHaveAttribute("data-marked");
  await click("Check word order");
  expect(sentence).toHaveAttribute("data-marked");
  expect(sentence.style.getPropertyValue("--tone-border")).toBe(edge);
  expect(screen.getByRole("status")).toHaveTextContent(said);
});

test("a skipped order was not wrong, and is read as Chinese", async () => {
  await open(1, quiz(ORDER));
  await click("I’m not sure — show explanation");
  const said = screen.getByRole("status");
  expect(said).toHaveTextContent(/^The answer is 我妈妈想去医院$/);
  expect(said.querySelector("span")).toHaveAttribute("lang", "zh-CN");
});

test("answering an option leaves the focus where it was", async () => {
  await open(1, quiz(GAP));
  const title = await arrived();
  // As Safari leaves it after a tap: on nothing.
  title.blur();
  fireEvent.click(option(/本/));
  await button("See results");
  // The explanation's effects have run by the next turn.
  await new Promise((resolve) => setTimeout(resolve));
  expect(document.body).toHaveFocus();
});

test("an ordinary quiz takes nothing off the retest list", async () => {
  const cleared = vi.spyOn(data, "clearRetest");
  shell.server.retests(shell.me).set(GAP, {
    item_id: GAP,
    level: 1,
    added_at: "2026-03-01T00:00:00+00:00",
  });
  await open(1, quiz(GAP));
  await arrived();
  fireEvent.click(option(/本/));
  await button("See results");
  expect(cleared).not.toHaveBeenCalled();
  expect([...shell.server.retests(shell.me).keys()]).toEqual([GAP]);
});

test("a quiz reads its level’s word lists as it opens", async () => {
  const read = vi.spyOn(words_, "wordsOfLevel");
  await open(2, "/test/quiz?level=2&q=hsk2-qq-measure-trousers");
  await arrived();
  // An effect of the screen: it may run after the screen is there.
  await vi.waitFor(() => {
    expect(read).toHaveBeenCalledWith(2);
  });
});

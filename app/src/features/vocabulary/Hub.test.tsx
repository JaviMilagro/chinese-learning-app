// The Vocabulary hub: docs/vocabulary.md 5.1 and 7a, docs/contracts/app.md.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { BrowserRouter, useRoutes } from "react-router";
import { expect, test, vi } from "vitest";
import { signIn } from "../../data/fake-supabase";
import { onboarded, setUpShell } from "../../data/test-shell";
import * as data from "../../data/functions";
import * as words from "../../lib/words";
import { filterCards, inBrowseOrder, topicsOf } from "./catalog";
import { vocabularyRoutes } from "./routes";

const shell = setUpShell("vocabulary");
const Screens = () => useRoutes(vocabularyRoutes);
const click = (name: string | RegExp) => {
  fireEvent.click(screen.getByRole("button", { name }));
};
const search = (value: string) => {
  fireEvent.change(screen.getByLabelText("Search words"), {
    target: { value },
  });
};
const counts = (text: string) =>
  vi.waitFor(() => {
    expect(screen.getByText(text)).toBeInTheDocument();
  });
const row = (word: string) =>
  screen.getByText(word, { selector: "span" }).closest("li");

async function open(level = 1, path = "/vocabulary") {
  shell.server.profiles.set(shell.me, { ...onboarded(), hsk_level: level });
  await signIn(shell.client, shell.me);
  history.replaceState(null, "", path);
  render(
    <BrowserRouter>
      <Screens />
    </BrowserRouter>,
  );
  await screen.findByRole("searchbox");
}

test.each([
  [1, "300 words"],
  [2, "497 words"],
  [3, "995 words"],
])("HSK %i lists every word up to it", async (level, total) => {
  await open(level);
  await counts(total);
});

test("a level above the first can be narrowed to its own words", async () => {
  await open(2);
  expect(screen.getAllByText("HSK 1").length).toBeGreaterThan(0);
  click("HSK 2 only");
  await counts("197 words");
  expect(location.search).toBe("?only=level");
  click("HSK 1–2");
  await counts("497 words");
});

test("HSK 1 has no level filter", async () => {
  await open(1);
  expect(
    screen.queryByRole("group", { name: "Filter by level" }),
  ).not.toBeInTheDocument();
});

test("search and topics narrow the list and stay in the address", async () => {
  await open(1);
  search("pengyou");
  await counts("4 words");
  expect(row("朋友")).toBeInTheDocument();
  expect(location.search).toBe("?q=pengyou");
  click("Workplace");
  await counts("0 words");
  click("Show all HSK 1");
  await counts("300 words");
  expect(screen.getByRole("button", { name: "All topics" })).toHaveFocus();
  expect(location.search).toBe("");
});

test("an address brings its filters", async () => {
  await open(1, "/vocabulary?topic=Workplace");
  await counts("9 words");
});

test("each word shows its status", async () => {
  shell.server.items(shell.me).set("word 的|de", {
    ...blank("的|de"),
    started_at: "2026-01-01T00:00:00+00:00",
    reps: 3,
    interval_days: 30,
    due_at: "2126-01-01T00:00:00+00:00",
  });
  await open(1);
  await vi.waitFor(() => {
    expect(row("的")).toHaveTextContent("Mastered");
  });
  expect(row("了")).toHaveTextContent("New");
});

const blank = (item_key: string) => ({
  kind: "word" as const,
  item_key,
  level: 1,
  source: "level" as const,
  saved_at: null,
  saved_at_level: null,
  snapshot: null,
  started_at: null,
  reps: 0,
  interval_days: 0,
  ease: 2.5,
  lapses: 0,
  last_rating: null,
  last_reviewed_at: null,
  due_at: null,
});

test("picking a level changes the list; a locked one says why", async () => {
  await open(1);
  Object.assign(shell.server.profiles.get(shell.me) ?? {}, {
    highest_unlocked_level: 2,
  });
  act(() => {
    dispatchEvent(new Event("online"));
  });
  search("x");
  await screen.findByRole("button", { name: "HSK level: HSK 1" });
  click("HSK level: HSK 1");
  await vi.waitFor(() => {
    click(/HSK 3 · Locked/);
  });
  expect(screen.getByRole("alert")).toHaveTextContent(/unlock HSK 3/);
  click("HSK level: HSK 1");
  click("HSK 2");
  await counts("497 words");
  expect(location.search).toBe("");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("words that cannot be loaded are said", async () => {
  vi.spyOn(words, "wordsOfLevel").mockRejectedValue(new Error("gone"));
  shell.server.profiles.set(shell.me, onboarded());
  await signIn(shell.client, shell.me);
  history.replaceState(null, "", "/vocabulary");
  render(
    <BrowserRouter>
      <Screens />
    </BrowserRouter>,
  );
  await screen.findByText(/words could not be loaded/);
  // docs/contracts/app.md: the way out of it.
  expect(screen.getByRole("button", { name: "Reload" })).toBeInTheDocument();
});

test("the page is named and each word can be played", async () => {
  await open(1);
  expect(document.title).toBe("Vocabulary · Learn Chinese");
  expect(document.activeElement).toBe(
    screen.getByRole("heading", { level: 1 }),
  );
  expect(
    screen.getByRole("button", { name: "Play 朋友 péngyou" }),
  ).toBeInTheDocument();
});

test("back leads Home", async () => {
  await open();
  click("Back to Home");
  expect(location.pathname).toBe("/");
});

// docs/vocabulary.md 3.2 and 7a.
test("the order and the topics of a list", () => {
  const card = (level: number, rank: number, topic: string) =>
    ({
      level,
      rank,
      topic,
      word: "",
      pinyin: "",
      meanings: [],
    }) as unknown as words.Card;
  const cards = inBrowseOrder([
    card(1, 1, "Workplace"),
    card(2, 2, "Basic Info"),
    card(2, 1, "Workplace"),
  ]);
  expect(cards.map((c) => `${String(c.level)}.${String(c.rank)}`)).toEqual([
    "2.1",
    "2.2",
    "1.1",
  ]);
  expect(topicsOf(cards)).toEqual(["Basic Info", "Workplace"]);
  expect(filterCards(cards, { topic: "Workplace", query: "" })).toHaveLength(2);
});

test.each([
  ["he", ["他", "喝"]],
  ["ten", ["十"]],
  ["学生", ["学生"]],
  ["学 生", ["学生"]],
  ["I", ["我"]],
])("a search for %s puts the best matches first", async (query, first) => {
  const lists = await Promise.all([1, 2, 3].map(words.wordsOfLevel));
  const found = filterCards(inBrowseOrder(lists.flat()), {
    topic: null,
    query,
  });
  const top = found.slice(0, 6).map((card) => card.word);
  expect(top[0]).toBe(first[0]);
  for (const word of first) expect(top).toContain(word);
});

const chips = () =>
  Array.from(
    screen.getByRole("group", { name: "Filter by topic" }).children,
    (chip) => chip.textContent,
  );

// docs/vocabulary.md 3.1, 3.2 and 7a.
test("the topics are the official ones, in order, of the words shown", async () => {
  await open(3);
  await counts("995 words");
  expect(chips()).toEqual([
    "All topics",
    "Basic Info",
    "Daily Life",
    "Education",
    "Workplace",
    "Nature & Environment",
    "Contemporary Society",
    "Culture & Traditions",
  ]);
  click("HSK 3 only");
  await counts("498 words");
  // No word of HSK 3 itself is Basic Info.
  expect(chips()).not.toContain("Basic Info");
});

// docs/vocabulary.md 7a: a badge says that a word is of a lower level.
test("only words of a lower level carry one, and the chips say which is on", async () => {
  await open(2);
  await counts("497 words");
  expect(screen.queryByText("HSK 2", { selector: "li *" })).toBeNull();
  const on = screen.getByRole("button", { name: "HSK 1–2" });
  const off = screen.getByRole("button", { name: "HSK 2 only" });
  expect(on).toHaveAttribute("aria-pressed", "true");
  expect(off).toHaveAttribute("aria-pressed", "false");
});

// docs/vocabulary.md 9.2, and the address that holds the search.
test("a search in the address is shown, and an empty result says what to try", async () => {
  await open(1, "/vocabulary?q=zzz");
  expect(screen.getByRole("searchbox")).toHaveValue("zzz");
  expect(screen.getByText("No words found")).toBeInTheDocument();
  expect(screen.getByText("你好")).toHaveAttribute("lang", "zh-CN");
  const entries = history.length;
  search("pengyou");
  await counts("4 words");
  // Filtering is not a step to go back over.
  expect(history.length).toBe(entries);
});

test("no word is called new before the rows are read", async () => {
  vi.spyOn(data, "useReviewItems").mockReturnValue(undefined);
  await open(1);
  await counts("300 words");
  expect(screen.queryByText("New")).not.toBeInTheDocument();
});

// The Vocabulary hub: docs/vocabulary.md 5.1 and 7a, docs/contracts/app.md.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { BrowserRouter } from "react-router";
import { expect, test, vi, onTestFinished } from "vitest";
import { signIn } from "../../data/fake-supabase";
import * as data from "../../data/functions";
import { onboarded } from "../../data/test-shell";
import * as words from "../../lib/words";
import { filterCards, inBrowseOrder, topicsOf } from "./catalog";
import { Screens, blank, click, open, shell } from "./testing";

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

async function openBrowse(level = 1, path = "/vocabulary?tab=browse") {
  await open(level, path);
  await screen.findByRole("searchbox");
  // The first rows are drawn first; this waits for the rest.
  await act(() => Promise.resolve());
}

// Rows put into a list already on screen came after its first ones.
function countFollowers() {
  let followed = 0;
  const watch = new MutationObserver((records) => {
    for (const record of records)
      if (record.target.nodeName === "UL") followed += record.addedNodes.length;
  });
  watch.observe(document.body, { childList: true, subtree: true });
  onTestFinished(() => {
    watch.disconnect();
  });
  return () => followed;
}

test.each([
  [1, "300 words"],
  [2, "497 words"],
  [3, "995 words"],
])("HSK %i lists every word up to it", async (level, total) => {
  await openBrowse(level);
  await counts(total);
});

test("the first rows are drawn first, and the rest follow", async () => {
  await open(1);
  await screen.findByRole("tablist");
  const followed = countFollowers();
  fireEvent.click(screen.getByRole("tab", { name: "Browse" }));
  await counts("300 words");
  await vi.waitFor(() => {
    expect(document.querySelectorAll("li[data-word]")).toHaveLength(300);
  });
  expect(followed()).toBe(270);
});

// After a reload only the browser knows the place, and it needs the whole list.
test("a list come to by its address, Back or a reload is whole at once", async () => {
  const followed = countFollowers();
  await openBrowse();
  await counts("300 words");
  expect(document.querySelectorAll("li[data-word]")).toHaveLength(300);
  expect(followed()).toBe(0);
});

test("a level above the first can be narrowed to its own words", async () => {
  await openBrowse(2);
  expect(screen.getAllByText("HSK 1").length).toBeGreaterThan(0);
  click("HSK 2 only");
  await counts("197 words");
  expect(location.search).toBe("?tab=browse&only=level");
  click("HSK 1–2");
  await counts("497 words");
});

test("HSK 1 has no level filter", async () => {
  await openBrowse(1);
  expect(
    screen.queryByRole("group", { name: "Filter by level" }),
  ).not.toBeInTheDocument();
});

test("search and topics narrow the list and stay in the address", async () => {
  await openBrowse(1);
  search("pengyou");
  await counts("4 words");
  expect(row("朋友")).toBeInTheDocument();
  expect(location.search).toBe("?tab=browse&q=pengyou");
  click("Workplace");
  await counts("0 words");
  click("Show all HSK 1");
  await counts("300 words");
  expect(screen.getByRole("button", { name: "All topics" })).toHaveFocus();
  expect(location.search).toBe("?tab=browse");
});

test("an address brings its filters", async () => {
  await openBrowse(1, "/vocabulary?tab=browse&topic=Workplace");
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
  await openBrowse(1);
  await vi.waitFor(() => {
    expect(row("的")).toHaveTextContent("Mastered");
  });
  expect(row("了")).toHaveTextContent("New");
});

test("picking a level changes the list; a locked one says why", async () => {
  await openBrowse(1);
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
  expect(location.search).toBe("?tab=browse");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("words that cannot be loaded are said", async () => {
  vi.spyOn(words, "wordsOfLevel").mockRejectedValue(new Error("gone"));
  shell.server.profiles.set(shell.me, onboarded());
  await signIn(shell.client, shell.me);
  history.replaceState(null, "", "/vocabulary?tab=browse");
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
  await openBrowse(1);
  expect(document.title).toBe("Vocabulary · Learn Chinese");
  expect(document.activeElement).toBe(
    screen.getByRole("heading", { level: 1 }),
  );
  expect(
    screen.getByRole("button", { name: "Play 朋友 péngyou" }),
  ).toBeInTheDocument();
});

test("back leads Home", async () => {
  await openBrowse();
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
  await open(3, "/vocabulary?tab=browse");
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
  await open(2, "/vocabulary?tab=browse");
  await counts("497 words");
  expect(screen.queryByText("HSK 2", { selector: "li *" })).toBeNull();
  const on = screen.getByRole("button", { name: "HSK 1–2" });
  const off = screen.getByRole("button", { name: "HSK 2 only" });
  expect(on).toHaveAttribute("aria-pressed", "true");
  expect(off).toHaveAttribute("aria-pressed", "false");
});

// docs/vocabulary.md 9.2, and the address that holds the search.
test("a search in the address is shown, and an empty result says what to try", async () => {
  await open(1, "/vocabulary?tab=browse&q=zzz");
  expect(await screen.findByRole("searchbox")).toHaveValue("zzz");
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
  await open(1, "/vocabulary?tab=browse");
  await counts("300 words");
  expect(screen.queryByText("New")).not.toBeInTheDocument();
});

test("search and topic last a visit to another tab", async () => {
  await openBrowse(1);
  search("pengyou");
  click("Daily Life");
  await vi.waitFor(() => {
    expect(location.search).toContain("topic=");
  });
  const asked = location.search;
  // Choosing the open tab changes nothing.
  fireEvent.click(screen.getByRole("tab", { name: "Browse" }));
  expect(location.search).toBe(asked);
  fireEvent.click(screen.getByRole("tab", { name: "Today" }));
  await screen.findByText("0 / 5");
  fireEvent.click(screen.getByRole("tab", { name: "Browse" }));
  expect(await screen.findByRole("searchbox")).toHaveValue("pengyou");
  expect(location.search).toBe(asked);
});

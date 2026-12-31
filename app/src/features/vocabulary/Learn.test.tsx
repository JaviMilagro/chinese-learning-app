// The word card: docs/vocabulary.md 5.2, docs/srs.md (Vocabulary Learn).

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { currentLearner } from "../../data/learner";
import { Unsaved } from "../../lib/unsaved";
import { wordsOfLevel, type Card } from "../../lib/words";
import { blank, click, open, shell } from "./testing";
import { WordCard } from "./WordCard";

const word = (id: string) => `/vocabulary/learn?word=${encodeURIComponent(id)}`;
const heading = (name: string) => screen.findByRole("heading", { name });
const stored = (id: string) => shell.server.items(shell.me).get(`word ${id}`);

test("a word not started can be added to review", async () => {
  await open(1, word("朋友|péngyou"));
  await heading("朋友");
  // The name follows the heading by a moment.
  await vi.waitFor(() => {
    expect(document.title).toBe("朋友 péngyou · Learn Chinese");
  });
  click(/Add & finish Tomorrow/);
  await heading("Well done!");
  expect(screen.getByText("Tomorrow")).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(stored("朋友|péngyou")).toMatchObject({
      level: 1,
      reps: 0,
      interval_days: 0,
      ease: 2.5,
      last_rating: null,
    });
  });
  expect(stored("朋友|péngyou")?.started_at).not.toBeNull();
  expect(stored("朋友|péngyou")?.due_at).not.toBeNull();
  // The header's button and the one under the list.
  const [, done] = screen.getAllByRole("button", {
    name: "Back to Vocabulary",
  });
  fireEvent.click(done as HTMLElement);
  await screen.findByRole("tablist");
});

test("a word already known is rated Easy", async () => {
  await open(1, word("朋友|péngyou"));
  await heading("朋友");
  click(/Already know In 4 days/);
  await heading("Well done!");
  // The count names the choice, and the word's row the day.
  expect(screen.getByText("Already know · In 4 days")).toBeInTheDocument();
  expect(screen.getByText("In 4 days")).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(stored("朋友|péngyou")).toMatchObject({
      reps: 1,
      interval_days: 4,
      ease: 2.65,
      last_rating: "easy",
    });
  });
});

test("no toast says a word was added where it was not saved", async () => {
  await open(1, "/vocabulary/learn");
  const known = { name: /^Already know/ };
  await screen.findByRole("button", known);
  const { outbox } = await currentLearner();
  vi.spyOn(outbox, "addOrSend").mockRejectedValue(new Unsaved());
  await act(async () => {
    fireEvent.click(screen.getByRole("button", known));
    await currentLearner();
  });
  await vi.waitFor(() => {
    expect(screen.queryByText(/marked known/)).not.toBeInTheDocument();
  });
});

test("a word already started keeps its schedule", async () => {
  shell.server.items(shell.me).set("word 朋友|péngyou", {
    ...blank("朋友|péngyou"),
    started_at: "2026-01-01T00:00:00+00:00",
    reps: 2,
    interval_days: 5,
    due_at: "2126-01-01T00:00:00+00:00",
  });
  await open(1, word("朋友|péngyou"));
  await heading("朋友");
  await screen.findByText(/Next review: in \d+ days/);
  expect(
    screen.queryByRole("button", { name: /Already know/ }),
  ).not.toBeInTheDocument();
  click("Done");
  await screen.findByRole("tablist");
});

// docs/vocabulary.md 3.4 to 3.6: one badge, and the rest in the note.
test.each([
  ["过去|guòqù@3", "New meaning at HSK 3", /Earlier at HSK 2/],
  ["睡觉|shuìjiào", "Separable · 离合词 (líhécí)", /Separable verb/],
  ["地图|dìtú", "Measure word: 张 (zhāng)", null],
])("%s says what is special about it", async (id, badge, note) => {
  await open(3, word(id));
  expect(await screen.findByText(badge)).toBeInTheDocument();
  if (note) expect(screen.getByText(note)).toBeInTheDocument();
});

test("the characters are behind a tap; the word plays slow too", async () => {
  await open(1, word("朋友|péngyou"));
  await heading("朋友");
  const parts = screen.getByRole("button", { name: "Character meanings" });
  expect(parts).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(parts);
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
  for (const name of [
    "Listen: 朋友 péngyou",
    "0.75× Slow: 朋友 péngyou",
    "Listen: the example sentence",
  ])
    expect(screen.getByRole("button", { name })).toBeInTheDocument();
});

// docs/vocabulary.md 5.2: its meaning would only repeat the card.
test("a word of one character has no character meanings", async () => {
  await open(1, word("茶|chá"));
  await heading("茶");
  expect(
    screen.queryByRole("button", { name: "Character meanings" }),
  ).not.toBeInTheDocument();
});

test("a word above the level is not shown", async () => {
  await open(1, word("过去|guòqù@3"));
  await screen.findByRole("tablist");
  expect(location.pathname).toBe("/vocabulary");
});

test("a row of the list opens its card, and back returns", async () => {
  await open(1, "/vocabulary?tab=browse&q=pengyou");
  fireEvent.click(await screen.findByRole("button", { name: /^朋友/ }));
  await heading("朋友");
  click("Back to Vocabulary");
  expect(await screen.findByRole("searchbox")).toHaveValue("pengyou");
});

test("a word often forgotten is pointed out", async () => {
  shell.server.items(shell.me).set("word 朋友|péngyou", {
    ...blank("朋友|péngyou"),
    started_at: "2026-01-01T00:00:00+00:00",
    lapses: 6,
  });
  await open(1, "/vocabulary?tab=browse&q=pengyou");
  expect(await screen.findByText("Tricky word")).toBeInTheDocument();
});

// docs/vocabulary.md 9.3: six lapses, not five.
test("a word forgotten five times is not yet pointed out", async () => {
  shell.server.items(shell.me).set("word 朋友|péngyou", {
    ...blank("朋友|péngyou"),
    started_at: "2026-01-01T00:00:00+00:00",
    lapses: 5,
  });
  await open(1, "/vocabulary?tab=browse&q=pengyou");
  await screen.findByText("Learning, 0 of 3 days right");
  expect(screen.queryByText("Tricky word")).not.toBeInTheDocument();
});

// docs/vocabulary.md 5.2: a started word shows where it stands.
test("the footer of a started word gives its status", async () => {
  shell.server.items(shell.me).set("word 朋友|péngyou", {
    ...blank("朋友|péngyou"),
    started_at: "2026-01-01T00:00:00+00:00",
  });
  await open(1, word("朋友|péngyou"));
  await heading("朋友");
  expect(await screen.findByText("Learning")).toBeInTheDocument();
});

test("a word of a lower level is stored at its own level", async () => {
  await open(3, word("地图|dìtú"));
  await heading("地图");
  click(/Add & finish/);
  await vi.waitFor(() => {
    expect(stored("地图|dìtú")).toMatchObject({ level: 3 });
  });
  cleanup();
  await open(3, word("朋友|péngyou"));
  await heading("朋友");
  click(/Add & finish/);
  await vi.waitFor(() => {
    expect(stored("朋友|péngyou")).toMatchObject({ level: 1 });
  });
});

// No card of HSK 1 to 3 has two callouts yet, so one is made up.
test("one badge: a new meaning first, the measure word in the note", async () => {
  const [card] = await wordsOfLevel(1);
  render(
    <WordCard
      card={{
        ...(card as Card),
        sense: 3,
        separable: true,
        note: null,
        measureWords: [
          { word: "个", pinyin: "gè" },
          { word: "张", pinyin: "zhāng" },
        ],
      }}
    />,
  );
  expect(screen.getByText("New meaning at HSK 3")).toBeInTheDocument();
  expect(screen.queryByText(/Separable/)).not.toBeInTheDocument();
  expect(screen.getByText("Measure word: 张 (zhāng)")).toBeInTheDocument();
});

// The second tap of a double tap would decide the next word unseen.
test("a second click in a row decides nothing", async () => {
  await open(1, word("朋友|péngyou"));
  await heading("朋友");
  fireEvent.click(screen.getByRole("button", { name: /Add & finish/ }), {
    detail: 2,
  });
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("朋友");
});

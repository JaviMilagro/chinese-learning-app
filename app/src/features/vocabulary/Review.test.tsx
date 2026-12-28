// Review and its summary: docs/vocabulary.md 5.3, 5.4 and 9.

import { act, fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { currentLearner } from "../../data/learner";
import { Unsaved } from "../../lib/unsaved";
import { wordsOfLevel, type Card } from "../../lib/words";
import { blank, click, heading, open, shell } from "./testing";

const PAST = "2026-03-01T00:00:00+00:00";

const row = (card: Card, more = {}) => ({
  ...blank(card.id),
  level: card.level,
  started_at: PAST,
  reps: 1,
  interval_days: 4,
  due_at: PAST,
  ...more,
});

// Stored as due, the first with the shortest interval.
function waiting(words: Card[]) {
  words.forEach((word, i) => {
    shell.server
      .items(shell.me)
      .set(`word ${word.id}`, row(word, { interval_days: i + 1 }));
  });
  return words;
}

// The first `count` words of `level`, due.
async function due(count: number, level = 1) {
  const words = (await wordsOfLevel(level)).slice(0, count);
  return waiting(words);
}

const stored = (id: string) => shell.server.items(shell.me).get(`word ${id}`);
const rating = (name: string) =>
  screen.getByRole("button", { name: new RegExp(`^${name} `) });
const started = () => screen.findByText(/HSK \d REVIEW/);

test("Today offers the review, and a rated card is stored", async () => {
  const [first, second] = (await due(2)) as [Card, Card];
  await open(1);
  expect(await screen.findByText("2 overdue · ~1 min")).toBeInTheDocument();
  expect(
    screen.getByText("2", { selector: "strong" }).parentElement,
  ).toHaveTextContent("2 due");
  click("Start review");
  await started();
  expect(heading()).toBe(first.word);
  expect(screen.queryByText(first.pinyin)).toBeNull();
  click("Pinyin hint");
  expect(screen.getByText(first.pinyin)).toBeInTheDocument();
  expect(screen.queryByRole("group", { name: "Rate your answer" })).toBeNull();
  click("Show answer");
  expect(screen.getByText(first.meanings.join("; "))).toBeInTheDocument();
  expect(screen.getByText("How well did you remember?")).toBeInTheDocument();
  fireEvent.click(rating("Good"));
  expect(heading()).toBe(second.word);
  expect(screen.getByText("2 / 2")).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(stored(first.id)).toMatchObject({ last_rating: "good", reps: 2 });
  });
});

test("Again brings the card back, and the summary counts it once", async () => {
  const [only] = (await due(1)) as [Card];
  await open(1, "/vocabulary/review");
  await started();
  click("Show answer");
  fireEvent.click(rating("Again"));
  expect(screen.getByText("Retry (1/3)")).toBeInTheDocument();
  // The same word again is not one more word.
  expect(screen.getByText("1 / 1 · Retry")).toBeInTheDocument();
  expect(screen.getByRole("progressbar")).toHaveAttribute("value", "1");
  click("Show answer");
  expect(rating("Easy")).toHaveTextContent("Tomorrow");
  fireEvent.click(rating("Easy"));
  expect(heading()).toBe("Well done!");
  expect(
    screen.getByText("1 HSK 1 word reviewed · 1 due tomorrow"),
  ).toBeInTheDocument();
  click("Rating breakdown");
  expect(screen.getByText("Again", { selector: "li" }).textContent).toBe(
    "1 Again",
  );
  await vi.waitFor(() => {
    expect(stored(only.id)).toMatchObject({ last_rating: "again" });
  });
  click(/^Learn 5 new words/);
  expect(await screen.findByText("HSK 1 NEW WORDS")).toBeInTheDocument();
});

test("a saved word with no card is a plain flashcard", async () => {
  shell.server.items(shell.me).set("word 辣|là", {
    ...blank("辣|là"),
    level: 4,
    source: "saved_from_test",
    saved_at: PAST,
    saved_at_level: 1,
    snapshot: { word: "辣", pinyin: "là", meanings: ["spicy"] },
  });
  await open(1);
  expect(await screen.findByText("1 saved · ~1 min")).toBeInTheDocument();
  click("Start review");
  await started();
  click("Show answer");
  expect(screen.getByText("spicy")).toBeInTheDocument();
  expect(screen.getByText("HSK 4")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Listen/ })).toBeNull();
  fireEvent.click(rating("Good"));
  await vi.waitFor(() => {
    expect(stored("辣|là")).toMatchObject({ level: 4, reps: 1 });
  });
});

test("ending early sums up what was rated, or just leaves", async () => {
  await due(2);
  await open(1);
  fireEvent.click(await screen.findByRole("button", { name: "Start review" }));
  await started();
  click("End session & view summary");
  expect(await screen.findByRole("tablist")).toBeInTheDocument();
  fireEvent.click(await screen.findByRole("button", { name: "Start review" }));
  await started();
  click("Show answer");
  fireEvent.click(rating("Easy"));
  click("End session & view summary");
  expect(heading()).toBe("Well done!");
  expect(screen.getByRole("listitem")).toHaveTextContent("Easy: In 4 days");
  // The header's arrow has the same name as the button under the words.
  fireEvent.click(
    screen
      .getAllByRole("button", { name: "Back to Vocabulary" })
      .at(-1) as HTMLElement,
  );
  expect(await screen.findByRole("tablist")).toBeInTheDocument();
});

test("with nothing waiting the address goes to Today", async () => {
  await open(1, "/vocabulary/review");
  expect(
    await screen.findByText(
      "Your review queue starts tomorrow once you learn your first words.",
    ),
  ).toBeInTheDocument();
  expect(location.pathname).toBe("/vocabulary");
  expect(screen.queryByRole("button", { name: "Start review" })).toBeNull();
});

test("all caught up says when the next one is", async () => {
  const [word] = (await wordsOfLevel(1)) as [Card];
  shell.server
    .items(shell.me)
    .set(`word ${word.id}`, row(word, { due_at: "2030-01-01T00:00:00Z" }));
  await open(1);
  expect(
    await screen.findByText(/^All caught up for today · Next review in \d+/),
  ).toBeInTheDocument();
});

// docs/vocabulary.md 5.2: the Learn summary leads to what is due.
test("the Learn summary offers the due words; Back then leaves", async () => {
  // Away from the new words the session teaches.
  const word = (await wordsOfLevel(1)).at(-1) as Card;
  shell.server.items(shell.me).set(`word ${word.id}`, row(word));
  await open(1, "/vocabulary/learn");
  await screen.findByText("HSK 1 NEW WORDS");
  for (let i = 1; i <= 5; i++) click(/Add (to review|& finish)/);
  click("Review due words");
  await started();
  expect(heading()).toBe(word.word);
  // The app was opened in the session this one took the place of.
  click("Back to Vocabulary");
  await screen.findByRole("tablist");
});

test("the words the quiz missed lead the review", async () => {
  const [sooner, missed] = (await due(2)) as [Card, Card];
  await open(1, "/vocabulary/review", { first: [missed.id] });
  await started();
  expect(heading()).toBe(missed.word);
  expect(heading()).not.toBe(sooner.word);
});

test("a saved word above the level keeps its card", async () => {
  const [card] = (await wordsOfLevel(2)) as [Card];
  shell.server.items(shell.me).set(`word ${card.id}`, {
    ...blank(card.id),
    level: 2,
    source: "saved_from_test",
    saved_at: PAST,
    saved_at_level: 1,
  });
  await open(1, "/vocabulary/review");
  await started();
  click("Show answer");
  expect(screen.getByText(`HSK 2 · ${card.pos}`)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /0\.75×/ })).toBeInTheDocument();
});

test("the next card starts with its hint closed, and a toast says when", async () => {
  const [first] = (await due(3)) as [Card];
  await open(1, "/vocabulary/review");
  await started();
  click("Pinyin hint");
  click("Show answer");
  fireEvent.click(rating("Again"));
  // Its name says it, "Hide pinyin" once opened, so it has no pressed state.
  expect(
    screen.getByRole("button", { name: "Pinyin hint" }),
  ).not.toHaveAttribute("aria-pressed");
  // Without the word: it may be the answer to what comes next.
  const toast = screen.getByText("Back in this session");
  expect(toast.textContent).not.toContain(first.word);
  click("Show answer");
  fireEvent.click(rating("Hard"));
  expect(screen.getByText(/^Back (tomorrow|in \d+ days)$/)).toBeInTheDocument();
});

test("no toast says when a word comes back if the rating was not saved", async () => {
  await due(3);
  await open(1, "/vocabulary/review");
  await started();
  const { outbox } = await currentLearner();
  vi.spyOn(outbox, "addOrSend").mockRejectedValue(new Unsaved());
  click("Show answer");
  await act(async () => {
    fireEvent.click(rating("Again"));
    await currentLearner();
  });
  await vi.waitFor(() => {
    expect(screen.queryByText("Back in this session")).not.toBeInTheDocument();
  });
});

// docs/vocabulary.md 5.3.
test("a word of one character has no breakdown line on its back", async () => {
  const [only] = (await due(1)) as [Card];
  expect(only.word).toHaveLength(1);
  await open(1, "/vocabulary/review");
  await started();
  click("Show answer");
  // The line would start with the character and its pinyin.
  expect(
    screen.queryByText(new RegExp(`^${only.word} \\(`)),
  ).not.toBeInTheDocument();
});

// docs/vocabulary.md 5.4: nothing is said when none is.
test("only words due tomorrow are counted so, of whichever levels", async () => {
  await due(1);
  const [other] = (await wordsOfLevel(2)) as [Card];
  shell.server.items(shell.me).set(`word ${other.id}`, {
    ...row(other, { interval_days: 9 }),
    source: "saved_from_test",
    saved_at: PAST,
    saved_at_level: 1,
  });
  await open(1, "/vocabulary/review");
  await started();
  for (let i = 0; i < 2; i++) {
    click("Show answer");
    fireEvent.click(rating("Easy"));
  }
  expect(screen.getByText("2 words reviewed")).toBeInTheDocument();
});

// The second click of a double tap lands on what the first one brought up.
test("on the summary a second click does nothing", async () => {
  await due(1);
  await open(1, "/vocabulary/review");
  await started();
  click("Show answer");
  fireEvent.click(rating("Good"));
  const [, under] = screen.getAllByRole("button", {
    name: "Back to Vocabulary",
  }) as [HTMLElement, HTMLElement];
  fireEvent.click(under, { detail: 2 });
  fireEvent.click(screen.getByRole("button", { name: /^Learn/ }), {
    detail: 2,
  });
  expect(heading()).toBe("Well done!");
});

test("Back after learning from a review opened by address stays in the app", async () => {
  await due(1);
  await open(1, "/vocabulary/review");
  await started();
  click("Show answer");
  fireEvent.click(rating("Good"));
  const place = () => (history.state as { idx: number }).idx;
  const before = place();
  click(/^Learn/);
  await screen.findByText("HSK 1 NEW WORDS");
  // Added, not replaced: there is a screen of the app to go back to.
  expect(place()).toBe(before + 1);
});

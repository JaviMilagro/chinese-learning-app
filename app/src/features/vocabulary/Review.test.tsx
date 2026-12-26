// Review and its summary: docs/vocabulary.md 5.3, 5.4 and 9.

import { fireEvent, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { synonymGroups, wordsOfLevel, type Card } from "../../lib/words";
import { makeBanks, swapGroups } from "./gapFill";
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

// The first words of `level` that share one bank: many, as 的 or 了, are never
// in one and are asked as cards only.
async function gapped(count: number, level = 1) {
  const all = await wordsOfLevel(level);
  const groups = [...(await synonymGroups()), ...(await swapGroups())];
  const words: Card[] = [];
  for (const word of all) {
    const banks = makeBanks([...words, word], level, all, [], groups);
    if (words.length < count && banks[0]?.words.length === words.length + 1)
      words.push(word);
  }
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

test("the gap-fill shows pinyin at HSK 1 and takes a wrong pick", async () => {
  const words = await gapped(5);
  await open(1, "/vocabulary/review");
  await started();
  click("Gap-fill");
  expect(screen.getByText("Pick a word (1 spare)")).toBeInTheDocument();
  const bank = within(screen.getByRole("group", { name: "Word bank" }));
  expect(bank.getAllByRole("button")).toHaveLength(6);
  const [first] = words as [Card];
  expect(bank.getByText(first.pinyin)).toBeInTheDocument();
  expect(screen.queryByText(first.example.english)).toBeNull();
  expect(screen.getByRole("button", { name: "Check answer" })).toBeDisabled();
  const other = words[1] as Card;
  fireEvent.click(bank.getByText(other.word));
  expect(screen.getByText(/^Picked [A-F]$/)).toBeInTheDocument();
  click("Check answer");
  expect(screen.getByText(/^Answer: [A-F]$/)).toBeInTheDocument();
  expect(
    screen.getByText(`Rate ${first.word} (${first.pinyin})`),
  ).toBeInTheDocument();
  expect(screen.getByText(first.example.english)).toBeInTheDocument();
  fireEvent.click(rating("Hard"));
  // Its place in the bank says it is done, and no other one's does.
  expect(screen.getAllByText(/^#\d$/)).toEqual([screen.getByText("#1")]);
  // Nothing picked is carried to the next gap.
  expect(screen.getByText("Pick A–F")).toBeInTheDocument();
  click("Cards");
  expect(
    screen.getByRole("button", { name: "Show answer" }),
  ).toBeInTheDocument();
});

// 看 and 看病 are synonyms that no swap line names; 我 is asked as a card only,
// which only the swap list says. Both lists are read.
test("the bank keeps synonyms apart and leaves the card-only words out", async () => {
  const cards = (await Promise.all([1, 3].map(wordsOfLevel))).flat();
  const words = ["搬|bān", "搬家|bānjiā", "我|wǒ"].map(
    (id) => cards.find((c) => c.id === id) as Card,
  );
  waiting(words);
  await open(3, "/vocabulary/review");
  await started();
  click("Gap-fill");
  const bank = within(screen.getByRole("group", { name: "Word bank" }));
  expect(bank.getByText("搬")).toBeInTheDocument();
  expect(bank.queryByText("搬家")).toBeNull();
  expect(bank.queryByText("我")).toBeNull();
});

test("with no word to ask in a gap there is no gap-fill to choose", async () => {
  const cards = await wordsOfLevel(1);
  waiting(
    ["我|wǒ", "了|le"].map((id) => cards.find((c) => c.id === id) as Card),
  );
  await open(1, "/vocabulary/review");
  await started();
  expect(screen.queryByRole("button", { name: "Gap-fill" })).toBeNull();
});

test("a tap on Gap-fill brings a gap to the front, until none is left", async () => {
  const cards = await wordsOfLevel(1);
  // Cards only, with a gap, cards only, with a gap.
  waiting(
    ["我|wǒ", "看|kàn", "了|le", "书|shū"].map(
      (id) => cards.find((c) => c.id === id) as Card,
    ),
  );
  await open(1, "/vocabulary/review");
  await started();
  expect(heading()).toBe("我");
  // There although the card in front has no gap.
  click("Gap-fill");
  expect(heading()).toBe("Word bank");
  expect(screen.getByText("1 / 4")).toBeInTheDocument();
  const answerGap = () => {
    const bank = screen.getByRole("group", { name: "Word bank" });
    fireEvent.click(within(bank).getAllByRole("button")[0] as HTMLElement);
    click("Check answer");
  };
  answerGap();
  expect(screen.getByText("Rate 看 (kàn)")).toBeInTheDocument();
  fireEvent.click(rating("Good"));
  // "Cards" changes how the word is asked, not which.
  click("Cards");
  expect(heading()).toBe("书");
  click("Gap-fill");
  answerGap();
  expect(screen.getByText("Rate 书 (shū)")).toBeInTheDocument();
  fireEvent.click(rating("Good"));
  expect(heading()).toBe("我");
  expect(
    screen.queryByRole("button", { name: /^(Gap-fill|Cards)$/ }),
  ).toBeNull();
  click("Show answer");
  fireEvent.click(rating("Good"));
  expect(heading()).toBe("了");
});

test("at HSK 3 nothing says the pinyin or the English", async () => {
  const [first] = (await gapped(1, 3)) as [Card];
  await open(3, "/vocabulary/review");
  await started();
  click("Gap-fill");
  expect(screen.queryByText(first.pinyin)).toBeNull();
  expect(screen.queryByText(first.example.english)).toBeNull();
  fireEvent.click(screen.getByText(first.word));
  click("Check answer");
  expect(screen.getByText("Correct")).toBeInTheDocument();
  expect(
    screen.getByText(first.example.pinyin, { exact: false }),
  ).toBeInTheDocument();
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
  // No gap can be made of it.
  expect(screen.queryByRole("button", { name: "Gap-fill" })).toBeNull();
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

test("a saved word above the level keeps its card, with no gap", async () => {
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
  expect(screen.queryByRole("button", { name: "Gap-fill" })).toBeNull();
  click("Show answer");
  expect(screen.getByText(`HSK 2 · ${card.pos}`)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /0\.75×/ })).toBeInTheDocument();
});

test("HSK 2 has pinyin in the gap-fill too", async () => {
  const [first] = (await gapped(1, 2)) as [Card];
  await open(2, "/vocabulary/review");
  await started();
  click("Gap-fill");
  const bank = within(screen.getByRole("group", { name: "Word bank" }));
  expect(bank.getByText(first.pinyin)).toBeInTheDocument();
});

test("the next card starts with its hint closed, and a toast says when", async () => {
  const [first] = (await due(3)) as [Card];
  await open(1, "/vocabulary/review");
  await started();
  click("Pinyin hint");
  click("Show answer");
  fireEvent.click(rating("Again"));
  expect(screen.getByRole("button", { name: "Pinyin hint" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  // Without the word: it may be the answer to what comes next.
  const toast = screen.getByText("Back in this session");
  expect(toast.textContent).not.toContain(first.word);
  click("Show answer");
  fireEvent.click(rating("Hard"));
  expect(screen.getByText(/^Back (tomorrow|in \d+ days)$/)).toBeInTheDocument();
});

test("a word still to come back has no number in the bank", async () => {
  await gapped(3);
  await open(1, "/vocabulary/review");
  await started();
  click("Gap-fill");
  const pick = () => {
    const bank = within(screen.getByRole("group", { name: "Word bank" }));
    fireEvent.click(bank.getAllByRole("button")[0] as HTMLElement);
    click("Check answer");
  };
  pick();
  fireEvent.click(rating("Again"));
  expect(screen.queryByText(/^#\d$/)).toBeNull();
  pick();
  fireEvent.click(rating("Good"));
  expect(screen.getAllByText(/^#\d$/)).toEqual([screen.getByText("#2")]);
});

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
  expect(
    screen.getByText("2 words reviewed · 0 due tomorrow"),
  ).toBeInTheDocument();
});

// The second click of a double tap lands on what the first one brought up.
test("in the gap-fill and the summary a second click does nothing", async () => {
  await gapped(1);
  await open(1, "/vocabulary/review");
  await started();
  click("Gap-fill");
  const bank = within(screen.getByRole("group", { name: "Word bank" }));
  const [option] = bank.getAllByRole("button") as [HTMLElement];
  fireEvent.click(option, { detail: 2 });
  expect(screen.getByText("Pick A–F")).toBeInTheDocument();
  fireEvent.click(option);
  const check = screen.getByRole("button", { name: "Check answer" });
  fireEvent.click(check, { detail: 2 });
  expect(screen.queryByRole("group", { name: "Rate your answer" })).toBeNull();
  fireEvent.click(check);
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

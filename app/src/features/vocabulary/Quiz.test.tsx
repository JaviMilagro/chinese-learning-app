// The word quiz: docs/vocabulary.md 5.5, 5.6 and 9.9, docs/srs.md.

import { fireEvent, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { answerWord } from "../../data/functions";
import { currentView } from "../../data/learner";
import { gameWords } from "../../lib/games";
import { wordsOfLevel, type Card } from "../../lib/words";
import { blank, click, open, shell } from "./testing";

const DUE = "2030-01-01T00:00:00+00:00";

// Every word of HSK 1 met and not due for years: whatever the quiz asks is one
// of them.
async function meet() {
  const words = await wordsOfLevel(1);
  for (const word of words)
    shell.server.items(shell.me).set(`word ${word.id}`, {
      ...blank(word.id),
      started_at: "2026-03-01T00:00:00+00:00",
      reps: 2,
      interval_days: 9,
      last_reviewed_at: "2026-03-01T00:00:00+00:00",
      due_at: DUE,
    });
  return words;
}

const prompt = () => screen.getByRole("heading", { level: 1 }).textContent;
const posts = () => shell.server.calls.filter((c) => c.method === "POST");
const stored = (word: Card) =>
  shell.server.items(shell.me).get(`word ${word.id}`);
const answers = () =>
  within(screen.getByRole("group", { name: "Answer choices" })).getAllByRole(
    "button",
  );

// Picks the right option, or another.
function answer(words: readonly Card[], right: boolean) {
  const word = words.find((w) => w.word === prompt() || w.gloss === prompt());
  if (!word) throw new Error(`no word asked: ${prompt()}`);
  const texts = [word.gloss, word.word];
  const option = answers().find(
    (button) =>
      texts.some((text) => within(button).queryByText(text) !== null) === right,
  );
  fireEvent.click(option as HTMLElement);
  return word;
}

test("a brand-new learner is offered the quiz, of 10 words", async () => {
  const words = await wordsOfLevel(1);
  await open(1);
  fireEvent.click(
    await screen.findByRole("link", { name: /Word quiz · 10 words/ }),
  );
  expect(await screen.findByText("HSK 1 WORD QUIZ")).toBeInTheDocument();
  expect(screen.getByText("1 / 10")).toBeInTheDocument();
  expect(words.map((w) => w.word)).toContain(prompt());
});

// docs/srs.md, Which words a round takes: the device is the only memory of a
// miss on a new word.
test("a new word the device remembers as missed is drawn first", async () => {
  const pool = gameWords(await wordsOfLevel(1), 1);
  const late = pool[50] as Card;
  // One number for every draw: the heaviest first, equals in the pool's order.
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  await open(1);
  await screen.findByRole("link", { name: /Word quiz/ });
  await answerWord(late, false, "quiz");
  fireEvent.click(screen.getByRole("link", { name: /Word quiz/ }));
  await screen.findByText("HSK 1 WORD QUIZ");
  const asked: Card[] = [];
  for (let i = 1; i <= 10; i++) {
    asked.push(answer(pool, true));
    click(i < 10 ? "Next" : /See results/);
  }
  vi.spyOn(Math, "random").mockRestore();
  expect(asked.map((w) => w.word)).toContain(late.word);
});

// docs/srs.md, Right days: a miss on a word not started stores nothing, and
// the device sees that it gets no day that date.
test("a new word missed stays new, and gets no day that date", async () => {
  const words = await wordsOfLevel(1);
  await open(1, "/vocabulary/quiz");
  await screen.findByText("HSK 1 WORD QUIZ");
  const missed = answer(words, false);
  await vi.waitFor(() => {
    expect(currentView().words).toMatchObject({
      missed: { ids: [missed.id] },
    });
  });
  expect(stored(missed)).toBeUndefined();
  await answerWord(missed, true, "quiz");
  expect(stored(missed)).toBeUndefined();
});

test("a clean round stores a right day each and can be played again", async () => {
  const words = await meet();
  await open(1);
  fireEvent.click(
    await screen.findByRole("link", { name: /Word quiz · 10 words/ }),
  );
  expect(await screen.findByText("HSK 1 WORD QUIZ")).toBeInTheDocument();
  const asked: Card[] = [];
  for (let i = 1; i <= 10; i++) {
    expect(screen.getByText(`${String(i)} / 10`)).toBeInTheDocument();
    expect(answers()).toHaveLength(4);
    asked.push(answer(words, true));
    click(i < 10 ? "Next" : "See results (10 / 10)");
  }
  expect(new Set(asked).size).toBe(10);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Clean sweep!",
  );
  expect(screen.queryByText("Missed words are due today.")).toBeNull();
  expect(screen.getByText("No missed words")).toBeInTheDocument();
  expect(
    screen.getByText("Right on 3 different days = mastered."),
  ).toBeInTheDocument();
  // The marks come as the answers are stored.
  await vi.waitFor(() => {
    expect(
      within(screen.getByRole("list", { name: "Right answers" })).getAllByText(
        "1 of 3 days right",
      ),
    ).toHaveLength(10);
  });
  await vi.waitFor(() => {
    for (const word of asked) expect(stored(word)?.right_dates).toHaveLength(1);
  });
  // A right day moves no review.
  for (const word of asked)
    expect(stored(word)).toMatchObject({ due_at: DUE, interval_days: 9 });
  const again = screen.getByRole("button", { name: "Play again" });
  const done = screen.getByRole("button", { name: "Done" });
  // After a clean sweep, another round is the main thing to do.
  expect(again.className).not.toBe(done.className);
  // The second click of a double tap on "See results" lands here.
  fireEvent.click(again, { detail: 2 });
  fireEvent.click(done, { detail: 2 });
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Clean sweep!",
  );
  click("Play again");
  expect(screen.getByText("1 / 10")).toBeInTheDocument();
});

// Opens the quiz from Today and misses its first word.
async function missFirst(words: readonly Card[]) {
  await open(1);
  fireEvent.click(await screen.findByRole("link", { name: /Word quiz/ }));
  await screen.findByText("HSK 1 WORD QUIZ");
  return answer(words, false);
}

// docs/vocabulary.md 5.6: only a started word is due after a miss. With every
// missed word started it is the test above that says so.
const DUE_LINE = /due today/;
const variantOf = (name: string) =>
  screen.getByRole("button", { name }).className;

test("with no missed word started, nothing is due and none to review", async () => {
  const words = await wordsOfLevel(1);
  await open(1, "/vocabulary/quiz");
  await screen.findByText("HSK 1 WORD QUIZ");
  for (let i = 1; i <= 10; i++) {
    answer(words, false);
    click(i < 10 ? "Next" : /See results/);
  }
  expect(screen.getByText("0 right · 10 missed")).toBeInTheDocument();
  expect(screen.getAllByText("Missed, 0 of 3 days right")).toHaveLength(10);
  expect(screen.queryByText(DUE_LINE)).toBeNull();
  expect(screen.queryByRole("button", { name: "Review these" })).toBeNull();
  // Play again is the main button.
  expect(variantOf("Play again")).toContain("primary");
});

test("with some missed words new, only the started ones are due", async () => {
  const pool = gameWords(await wordsOfLevel(1), 1);
  const met = pool.slice(0, 5);
  for (const word of met)
    shell.server.items(shell.me).set(`word ${word.id}`, {
      ...blank(word.id),
      started_at: "2026-03-01T00:00:00+00:00",
      reps: 2,
      interval_days: 9,
      due_at: DUE,
    });
  // One number for every draw: the ten asked are the first ten of the pool.
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  await open(1, "/vocabulary/quiz");
  await screen.findByText("HSK 1 WORD QUIZ");
  for (let i = 1; i <= 10; i++) {
    answer(pool, false);
    click(i < 10 ? "Next" : /See results/);
  }
  vi.spyOn(Math, "random").mockRestore();
  expect(
    screen.getByText("Missed words you have started are due today."),
  ).toBeInTheDocument();
  expect(screen.getAllByText("Missed, 0 of 3 days right")).toHaveLength(10);
  await vi.waitFor(() => {
    for (const word of met) expect(stored(word)?.due_at).not.toBe(DUE);
  });
  click("Review these");
  expect(await screen.findByText("HSK 1 REVIEW")).toBeInTheDocument();
  // Five are waiting: the started ones alone.
  expect(screen.getByText("1 / 5")).toBeInTheDocument();
  expect(met.map((w) => w.word)).toContain(
    screen.getByRole("heading", { level: 1 }).textContent,
  );
});

test("a miss makes the word due as it is given", async () => {
  const words = await meet();
  const missed = await missFirst(words);
  expect(screen.getByText("✗")).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(stored(missed)?.due_at).not.toBe(DUE);
  });
  expect(stored(missed)).toMatchObject({ reps: 2, interval_days: 9 });
  click("Next");
  for (let i = 2; i <= 9; i++) {
    answer(words, true);
    click("Next");
  }
  answer(words, true);
  click("See results (9 / 10)");
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Nice work!",
  );
  expect(screen.getByText("9 right · 1 missed")).toBeInTheDocument();
  expect(screen.getByText("Missed words are due today.")).toBeInTheDocument();
  const list = screen.getAllByRole("list")[0] as HTMLElement;
  expect(list).toHaveTextContent(missed.word);
  expect(list).toHaveTextContent("Missed, 0 of 3 days right");
  click("Review these");
  expect(await screen.findByText("HSK 1 REVIEW")).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    missed.word,
  );
  click("Back to Vocabulary");
  await screen.findByRole("tablist");
});

test("the direction changes at the next question, and pinyin can hide", async () => {
  const words = await meet();
  await open(1, "/vocabulary/quiz");
  await screen.findByText("HSK 1 WORD QUIZ");
  const first = prompt();
  const pinyin = String(words.find((w) => w.word === first)?.pinyin);
  expect(screen.getByText(pinyin)).toBeInTheDocument();
  click("Pinyin on");
  expect(screen.queryByText(pinyin)).toBeNull();
  click("English to Chinese");
  // Not this question: that would give it away.
  expect(prompt()).toBe(first);
  expect(
    screen.getByText("Switches to EN → 中文 from next question"),
  ).toBeInTheDocument();
  answer(words, true);
  // Answered, the pinyin shows.
  expect(screen.getByText(pinyin, { selector: "p" })).toBeInTheDocument();
  // And the pick stands.
  for (const option of answers()) fireEvent.click(option);
  expect(screen.getByText("1 / 1 right")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Next" }), { detail: 2 });
  expect(prompt()).toBe(first);
  click("Next");
  expect(words.map((w) => w.gloss)).toContain(prompt());
  for (let i = 2; i <= 9; i++) {
    answer(words, false);
    click("Next");
  }
  click("Chinese to English");
  expect(
    screen.getByText("中文 → EN applies to your next round"),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "English to Chinese" }),
  ).toHaveAttribute("aria-pressed", "true");
  answer(words, false);
  click(/See results/);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Round complete",
  );
  click("Play again");
  // The next round starts the new way.
  expect(words.map((w) => w.word)).toContain(prompt());
  click("English to Chinese");
  for (let i = 1; i <= 10; i++) {
    answer(words, false);
    click(i < 10 ? "Next" : /See results/);
  }
  expect(screen.getByText("Missed words are due today.")).toBeInTheDocument();
  click("Play again");
  expect(words.map((w) => w.gloss)).toContain(prompt());
});

test.each([
  [6, "Nice work!"],
  [5, "Round complete"],
])("%i right of 10 reads %s", async (right, title) => {
  const words = await meet();
  await open(1, "/vocabulary/quiz");
  await screen.findByText("HSK 1 WORD QUIZ");
  for (let i = 1; i <= 10; i++) {
    answer(words, i <= right);
    click(i < 10 ? "Next" : /See results/);
  }
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(title);
});

test("leaving in the middle of a round keeps what was answered", async () => {
  const words = await meet();
  const missed = await missFirst(words);
  click("Back to Vocabulary");
  await screen.findByRole("tablist");
  await vi.waitFor(() => {
    expect(stored(missed)?.missed_date).toBeTruthy();
  });
  // One answer, one write, however it is tapped.
  expect(posts()).toHaveLength(1);
});

test("the results mark a mastered word, and Done goes to the hub", async () => {
  const words = await meet();
  for (const word of words)
    Object.assign(stored(word) ?? {}, { interval_days: 30 });
  await open(1, "/vocabulary/quiz");
  await screen.findByText("HSK 1 WORD QUIZ");
  for (let i = 1; i <= 10; i++) {
    answer(words, true);
    click(i < 10 ? "Next" : "See results (10 / 10)");
  }
  expect(
    within(screen.getByRole("list", { name: "Right answers" })).getAllByText(
      "Mastered",
    ),
  ).toHaveLength(10);
  click("Done");
  expect(await screen.findByRole("tablist")).toBeInTheDocument();
});

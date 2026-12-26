// The end of a quiz: its results and the last quiz's (docs/test-me.md §4).

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { expect, test, vi } from "vitest";
import * as data from "../../data/functions";
import { quizOfLevel } from "./quizFile";
import { Results } from "./Results";
import { button, click, open, shell } from "./testing";

const GAP = "hsk1-qq-measure-book";
const ORDER = "hsk1-qq-order-mother";
const HEARD = "hsk1-qq-reply-time";

const quiz = (ids: string[], more = "") =>
  `/test/quiz?level=1&q=${ids.join(",")}${more}`;
const main = () => document.body.textContent;
const results = () => [...shell.server.results(shell.me).values()];
const next = async () => {
  await click(/^(Next question|See results)$/);
};
const answer = async (name: RegExp) => {
  fireEvent.click(
    within(
      await screen.findByRole("group", { name: "Answer choices" }),
    ).getByRole("button", { name }),
  );
};
const order = async (...words: string[]) => {
  const pool = await screen.findByRole("group", { name: "Words" });
  for (const word of words)
    fireEvent.click(
      within(pool).getByRole("button", { name: new RegExp(word) }),
    );
  await click("Check word order");
};
const resultsShown = () =>
  screen.findByRole("heading", { name: "Quiz results" });

// The gap right, the order wrong, the recording not caught.
async function finish(ids = [GAP, ORDER, HEARD]) {
  await open(1, quiz(ids));
  await answer(/本/);
  await next();
  await order("想", "我妈妈", "去医院");
  await next();
  await click(/didn’t catch/);
  await next();
  await resultsShown();
}

test("a finished quiz is shown and stored once", async () => {
  await finish();
  expect(main()).toContain("1 of 3 questions right");
  expect(main()).toContain("33%");
  expect(main()).toContain("Below the HSK 1 pass mark (60%)");
  expect(main()).toContain("Items missed · 2");
  expect(main()).toContain("HSK 1 · Quick Quiz");
  expect(main()).toContain("Solid work!");
  // Each missed question: its name, skill and explanation.
  expect(main()).toContain(
    "我妈妈想去医院 wǒ māma xiǎng qù yīyuàn · Sentences",
  );
  expect(main()).toContain("想 (xiǎng) comes before the verb");
  // Below the line, and a third of the ring filled.
  const card = screen.getByText("33%").closest("section");
  expect(card?.style.getPropertyValue("--tone-text")).toBe("#A8451B");
  const [, arc] = card?.querySelectorAll("circle") ?? [];
  expect(Number(arc?.getAttribute("stroke-dashoffset"))).toBeCloseTo(130.5, 0);
  await vi.waitFor(() => {
    expect(results()).toHaveLength(1);
  });
  expect(results()[0]).toMatchObject({
    mode: "quiz",
    level: 1,
    status: "final",
    total_items: 3,
    correct_items: 1,
    missed: [
      { itemId: ORDER, answer: "想我妈妈去医院" },
      { itemId: HEARD, answer: null },
    ],
    skills: ["reading", "grammar", "listening"],
    asked: [GAP, ORDER, HEARD],
  });
  // A reload of the results stores nothing again, nor starts the quiz again.
  const path = `${location.pathname}${location.search}`;
  const state: unknown = history.state;
  cleanup();
  await open(1, path, state);
  await resultsShown();
  expect(results()).toHaveLength(1);
});

test("the score of each skill is behind a tap", async () => {
  await finish();
  await click("By skill");
  const panel = screen.getByRole("button", { name: "By skill" });
  const rows = within(panel.parentElement ?? panel).getAllByRole("listitem");
  expect(rows.map((row) => row.textContent)).toEqual([
    "Reading & Vocab 1 / 1",
    "Sentences 0 / 1",
    "Listening 0 / 1",
  ]);
});

test("the last quiz is opened from the hub, with its skills", async () => {
  await finish();
  await click("New quiz");
  fireEvent.click(await screen.findByRole("link", { name: /Last HSK 1 quiz/ }));
  await resultsShown();
  expect(main()).toContain("1 of 3 questions right");
  expect(main()).toContain("Items missed · 2");
  expect(await button("By skill")).toBeInTheDocument();
});

test.each([
  ["nothing was kept of what it asked", null],
  ["a question it asked is gone", [GAP, "hsk1-qq-gone"]],
])("a stored quiz has no score by skill when %s", async (_, asked) => {
  stored(asked, 2);
  await open(1, "/test/quiz/results?level=1");
  await resultsShown();
  expect(screen.queryByRole("button", { name: "By skill" })).toBeNull();
});

test("there is no last quiz to open without one", async () => {
  await open(1, "/test/quiz/results?level=1");
  expect(await screen.findByRole("tablist")).toBeInTheDocument();
});

const stored = (
  asked: string[] | null,
  total: number,
  correct = total,
  { id = "a", level = 1, missed = [] as string[], day = 1 } = {},
) =>
  shell.server.results(shell.me).set(id, {
    id,
    mode: "quiz",
    level,
    status: "final",
    created_at: `2026-03-0${String(day)}T00:00:00+00:00`,
    total_items: total,
    correct_items: correct,
    missed: missed.map((itemId) => ({ itemId, answer: null })),
    skills: ["reading"],
    asked,
    length: null,
    delivery: null,
    form_id: null,
    sections: null,
    parts: null,
    total: null,
    passed: null,
    band: null,
  });

test("a question had before comes after those not had", async () => {
  const file = await quizOfLevel(1);
  const ids = (file?.items ?? [])
    .filter((item) => item.skill === "listening")
    .map((item) => item.itemId);
  // Every listening question but five has been asked.
  stored(ids.slice(5), 1);
  await open(1, "/test?n=5&skills=listening");
  // The results have been read once the last quiz's card is there.
  await screen.findByRole("link", { name: /Last HSK 1 quiz/ });
  await click(/^Start/);
  const asked = new URLSearchParams(location.search).get("q")?.split(",");
  expect(asked?.sort()).toEqual(ids.slice(0, 5).sort());
});

test("a score of just the pass mark is at it", async () => {
  stored(null, 5, 3);
  await open(1, "/test/quiz/results?level=1");
  await resultsShown();
  expect(main()).toContain("At or above the HSK 1 pass mark (60%)");
  const card = screen.getByText("60%").closest("section");
  expect(card?.style.getPropertyValue("--tone-text")).toBe("#1F7A55");
  // With nothing missed there is no list.
  expect(main()).not.toContain("Items missed");
});

test("a missed meaning question is listed by its word", async () => {
  await open(1, quiz(["hsk1-qq-word-meaning-ping2guo3-82f9679c"]));
  await click(/not sure/);
  await next();
  await resultsShown();
  expect(main()).toContain("苹果 píngguǒ");
});

test("the second tap of a double tap does not leave the results", async () => {
  await finish();
  fireEvent.click(await button("New quiz"), { detail: 2 });
  await resultsShown();
});

test("the same quiz finished twice has one name, so is stored once", async () => {
  const sent = vi.spyOn(data, "saveQuizResult");
  await open(1, quiz([GAP]));
  await answer(/本/);
  // The entry as another tab would copy it, before the quiz is finished.
  const path = `${location.pathname}${location.search}`;
  const state: unknown = history.state;
  await next();
  await resultsShown();
  cleanup();
  await open(1, path, state);
  await next();
  await resultsShown();
  const [first, second] = sent.mock.calls.map(([result]) => result.id);
  expect(second).toBe(first);
  await vi.waitFor(() => {
    expect(results()).toHaveLength(1);
  });
});

test("the last quiz is this level’s, not a later one of another", async () => {
  stored(null, 5, 3);
  stored(null, 10, 1, { id: "b", level: 2, day: 2 });
  await open(1, "/test/quiz/results?level=1");
  await resultsShown();
  expect(main()).toContain("3 of 5 questions right");
});

test.each([
  [["hsk1-qq-gone", GAP], "1 question is no longer available."],
  [["hsk1-qq-gone", "hsk1-qq-lost"], "2 questions are no longer available."],
])("a missed question that is gone still counts: %s", async (ids, line) => {
  stored(null, 5, 3, { missed: ids });
  await open(1, "/test/quiz/results?level=1");
  await resultsShown();
  expect(main()).toContain("Items missed · 2");
  expect(main()).toContain(line);
});

test("a level with no pass line says nothing of one", () => {
  render(
    <Results
      level={7}
      total={2}
      correct={0}
      missed={[]}
      asked={null}
      onDone={() => undefined}
    />,
  );
  expect(main()).toContain("0 of 2 questions right");
  expect(main()).not.toMatch(/pass|benchmark|below/i);
  // Nothing right fills nothing: only the track is drawn.
  expect(document.querySelectorAll("circle")).toHaveLength(1);
});

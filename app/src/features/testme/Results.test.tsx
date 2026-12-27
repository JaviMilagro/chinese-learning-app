// The end of a quiz: results, where a missed question goes, and Retest missed
// (docs/test-me.md §4 and §5.4).

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, test, vi } from "vitest";
import * as data from "../../data/functions";
import * as words from "../../lib/words";
import { quizOfLevel } from "./quizFile";
import { Results } from "./Results";
import { button, click, open, shell } from "./testing";

const GAP = "hsk1-qq-measure-book";
const ORDER = "hsk1-qq-order-mother";
const HEARD = "hsk1-qq-reply-time";

const quiz = (ids: string[], more = "") =>
  `/test/quiz?level=1&q=${ids.join(",")}${more}`;
const main = () => document.body.textContent;
const retests = () => [...shell.server.retests(shell.me).keys()];
const results = () => [...shell.server.results(shell.me).values()];
const saved = () =>
  [...shell.server.items(shell.me).values()].map((row) => ({
    key: row.item_key,
    kind: row.kind,
    level: row.level,
    source: row.source,
  }));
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
  expect(screen.getByText("HSK 1 · Quick Quiz")).toHaveAttribute("lang", "en");
  expect(main()).toContain("Round complete");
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
  // Each row in the colour of its own score.
  expect(rows.map((row) => row.style.getPropertyValue("--tone-text"))).toEqual([
    "#1F7A55",
    "#A8451B",
    "#A8451B",
  ]);
});

test("a missed word is not named again in its explanation", async () => {
  const word = "hsk1-qq-word-meaning-ping2guo3-82f9679c";
  await open(1, quiz([word]));
  await answer(/egg/);
  // Under the question nothing stands above it, so it says the word.
  await button("See results");
  expect(main()).toContain("苹果 (píngguǒ): apple.");
  await next();
  await resultsShown();
  expect(screen.getByRole("listitem")).toHaveTextContent("apple.");
  expect(main()).not.toContain("苹果 (píngguǒ)");
});

// Where the browser cannot tell whether the foot is stuck, ui/Dock draws its
// fill for what the screen says is long.
test.each([
  [[GAP, ORDER], false],
  [[GAP, ORDER, HEARD], true],
])("the foot is told when much is missed: %s", async (missed, long) => {
  stored(null, missed.length, 0, { missed });
  await open(1, "/test?tab=quiz");
  fireEvent.click(await screen.findByRole("link", { name: /Last HSK 1 quiz/ }));
  await resultsShown();
  expect(document.querySelector("[data-long]") !== null).toBe(long);
});

test("nothing is sent anywhere by itself, and each miss goes by a tap", async () => {
  await finish();
  await vi.waitFor(() => {
    expect(results()).toHaveLength(1);
  });
  expect(retests()).toEqual([]);
  expect(saved()).toEqual([]);
  expect(main()).toContain("0 of 2 saved");
  await click("Add to Retest: 我妈妈想去医院");
  expect(await button("Added to Retest: 我妈妈想去医院")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await vi.waitFor(() => {
    expect(retests()).toEqual([ORDER]);
  });
  const all = await button("Save all missed items");
  all.focus();
  fireEvent.click(all);
  const done = await button("All missed items saved ✓");
  // It says it is done and keeps the focus.
  expect(done).toHaveAttribute("aria-disabled", "true");
  expect(done).toHaveFocus();
  expect(main()).toContain("2 of 2 saved");
  await vi.waitFor(() => {
    expect(retests()).toEqual([ORDER, HEARD]);
  });
});

test("a missed word goes to Vocabulary with its card’s level", async () => {
  // Asked at HSK 1, the card is its own level's.
  await open(1, quiz([GAP]));
  await answer(/口/);
  await click("Save to Vocabulary");
  await vi.waitFor(() => {
    expect(saved()).toEqual([
      {
        key: "本|běn",
        kind: "word",
        level: 1,
        source: "saved_from_test",
      },
    ]);
  });
  expect(await button("Saved to Vocabulary")).toBeInTheDocument();
});

test("a right answer has nothing to send", async () => {
  await open(1, quiz([GAP]));
  await answer(/本/);
  await button("See results");
  expect(screen.queryByRole("button", { name: /Save to/ })).toBeNull();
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

const list = (...ids: string[]) => {
  for (const [i, item_id] of ids.entries())
    shell.server.retests(shell.me).set(item_id, {
      item_id,
      level: 1,
      added_at: `2026-03-01T00:00:${String(i).padStart(2, "0")}+00:00`,
    });
};

test("Retest asks the list; right takes a question off, wrong keeps it", async () => {
  const cleared = vi.spyOn(data, "clearRetest");
  const kept = vi.spyOn(data, "saveQuizResult");
  list(ORDER, HEARD);
  await open(1);
  fireEvent.click(await screen.findByRole("link", { name: /Retest missed/ }));
  expect(location.search).toContain("retest=1");
  await order("我妈妈", "想", "去医院");
  await vi.waitFor(() => {
    expect(retests()).toEqual([HEARD]);
  });
  await next();
  await click(/didn’t catch/);
  // Already there.
  await button("Added to Retest");
  await next();
  await screen.findByRole("heading", { name: "Retest results" });
  expect(retests()).toEqual([HEARD]);
  // Its own title and way on.
  expect(main()).toContain("HSK 1 · Retest");
  screen.getByRole("heading", { name: "Retest results" });
  expect(main()).not.toContain("pass mark");
  await button("Done");
  expect(screen.queryByRole("button", { name: "New quiz" })).toBeNull();
  // Only the right answer cleared, and a retest stores no result.
  expect(cleared).toHaveBeenCalledExactlyOnceWith(ORDER);
  expect(kept).not.toHaveBeenCalled();
  // The one that is left, again.
  await click("Retest missed");
  expect(await screen.findByText("1 / 1")).toBeInTheDocument();
});

test("Retest takes the oldest twenty at most", async () => {
  const file = await quizOfLevel(1);
  const ids = file?.items.map((item) => item.itemId) ?? [];
  list(...ids.slice(0, 25));
  await open(1);
  const link = await screen.findByRole("link", { name: /Retest missed/ });
  expect(link).toHaveTextContent("25 missed HSK 1 questions");
  const q = new URL(link.getAttribute("href") ?? "", "http://x").searchParams;
  expect(q.get("q")?.split(",")).toEqual(ids.slice(0, 20));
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
  expect(main()).toContain("Nice work!");
  const card = screen.getByText("60%").closest("section");
  expect(card?.style.getPropertyValue("--tone-text")).toBe("#1F7A55");
  // With nothing missed there is no list.
  expect(main()).not.toContain("Items missed");
});

test("the second tap of a double tap saves, leaves and retests nothing", async () => {
  await finish();
  const send = vi.spyOn(data, "addToRetest");
  fireEvent.click(await button("Save all missed items"), { detail: 2 });
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(await button("New quiz"), { detail: 2 });
  await resultsShown();
  list(ORDER);
  await click("Save all missed items");
  fireEvent.click(await button("Retest missed"), { detail: 2 });
  await resultsShown();
});

test("Retest from the results takes this screen's place", async () => {
  list(HEARD);
  await finish([GAP, ORDER, HEARD]);
  const entries = history.length;
  await click("Retest missed");
  expect(location.search).toContain("retest=1");
  expect(history.length).toBe(entries);
});

test("the results' Retest has the level's oldest twenty", async () => {
  const file = await quizOfLevel(1);
  const ids = file?.items.map((item) => item.itemId) ?? [];
  list(...ids.slice(0, 25));
  stored(null, 5);
  await open(1, "/test/quiz/results?level=1");
  await click("Retest missed");
  const q = new URLSearchParams(location.search).get("q");
  expect(q?.split(",")).toEqual(ids.slice(0, 20));
});

test("the results' Retest is not offered for another level's list", async () => {
  shell.server.retests(shell.me).set(ORDER, {
    item_id: ORDER,
    level: 2,
    added_at: "2026-03-01T00:00:00+00:00",
  });
  stored(null, 5);
  await open(1, "/test/quiz/results?level=1");
  await resultsShown();
  await vi.waitFor(() => {
    expect(screen.queryByRole("button", { name: "Retest missed" })).toBeNull();
  });
});

test("a missed meaning question is listed by its word", async () => {
  await open(1, quiz(["hsk1-qq-word-meaning-ping2guo3-82f9679c"]));
  await click(/not sure/);
  await next();
  await resultsShown();
  expect(main()).toContain("苹果 píngguǒ");
});

test("a word still being learnt is not saved yet", async () => {
  shell.server.items(shell.me).set("word 本|běn", {
    kind: "word",
    item_key: "本|běn",
    level: 1,
    source: "level",
    saved_at: null,
    saved_at_level: null,
    snapshot: null,
    started_at: "2026-03-01T00:00:00+00:00",
    reps: 1,
    interval_days: 1,
    ease: 2.5,
    lapses: 0,
    last_rating: "good",
    last_reviewed_at: "2026-03-01T00:00:00+00:00",
    due_at: "2026-03-02T00:00:00+00:00",
  });
  await open(1, quiz([GAP]));
  await answer(/口/);
  // Read by now, or it would say the same for want of the rows.
  await vi.waitFor(() => {
    expect(shell.server.items(shell.me).size).toBe(1);
  });
  expect(await button("Save to Vocabulary")).toHaveAttribute(
    "aria-disabled",
    "false",
  );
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

test("with nothing left to save from, there is no count and no button", async () => {
  stored(null, 5, 3, { missed: ["hsk1-qq-gone", "hsk1-qq-lost"] });
  await open(1, "/test/quiz/results?level=1");
  await resultsShown();
  expect(main()).toContain("Items missed · 2");
  expect(main()).not.toMatch(/\d of \d saved/);
  expect(screen.queryByRole("button", { name: /missed items/i })).toBeNull();
});

test("with a question gone, nothing says all are saved", async () => {
  stored(null, 5, 3, { missed: ["hsk1-qq-gone", HEARD] });
  await open(1, "/test/quiz/results?level=1");
  await resultsShown();
  await click("Save missed items");
  expect(await button("Missed items saved ✓")).toBeInTheDocument();
  expect(main()).not.toMatch(/All missed/i);
});

test("the last quiz reads its level’s word lists as it opens", async () => {
  const read = vi.spyOn(words, "wordsOfLevel");
  stored(null, 5, 3, { level: 2 });
  await open(2, "/test/quiz/results?level=2");
  await resultsShown();
  // An effect of the screen: it may run after the screen is there.
  await vi.waitFor(() => {
    expect(read).toHaveBeenCalledWith(2);
  });
});

test("a level with no pass line says nothing of one", () => {
  render(
    <MemoryRouter>
      <Results
        level={7}
        quiz={{ stimuli: [], items: [] }}
        total={2}
        correct={0}
        missed={[]}
        asked={null}
        onDone={() => undefined}
      />
    </MemoryRouter>,
  );
  expect(main()).toContain("0 of 2 questions right");
  expect(main()).not.toMatch(/pass|benchmark|below/i);
  // Nothing right fills nothing: only the track is drawn.
  expect(document.querySelectorAll("circle")).toHaveLength(1);
});

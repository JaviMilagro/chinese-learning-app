// The Test Me hub: docs/test-me.md §1, §4.1 and §10.

import { act, fireEvent, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { onboarded } from "../../data/test-shell";
import { skillLabel } from "./picks";
import * as files from "./quizFile";
import { quizOfLevel } from "./quizFile";
import { button, click, open, shell } from "./testing";

// The row that says which skills are on, and opens to change them.
const row = () => screen.findByRole("button", { name: /^Skills · / });
const toggleSkills = async () => {
  fireEvent.click(await row());
};
// What is in a group of picks, the skills' row opened for them.
const group = async (name: string) => {
  if (
    name === "Skills" &&
    (await row()).getAttribute("aria-expanded") === "false"
  )
    await toggleSkills();
  return within(await screen.findByRole("group", { name }));
};
const pressed = async (name: string) =>
  (await group(name))
    .getAllByRole("button", { pressed: true })
    .map((b) => b.textContent.replace("✓", ""));
const skills = async () =>
  (await group("Skills"))
    .getAllByRole("button")
    .map((b) => b.textContent.replace("✓", ""));
const chip = async (name: RegExp) =>
  (await group("Skills")).getByRole("button", { name });
const tick = async (name: RegExp) => {
  fireEvent.click(await chip(name));
};

test("a learner starts with ten questions and every skill of the level", async () => {
  await open(1);
  expect(await pressed("Number of questions")).toEqual(["10"]);
  const all = ["Reading & Vocab", "Pinyin & Tones", "Sentences", "Listening"];
  expect(await row()).toHaveAccessibleName("Skills · All 4");
  expect(await row()).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByRole("group", { name: "Skills" })).toBeNull();
  expect(await skills()).toEqual(all);
  expect(await pressed("Skills")).toEqual(all);
  expect(await button("Start 10-question HSK 1 quiz")).toBeInTheDocument();
});

test("Start names the level and the chosen questions in the address", async () => {
  await open(1);
  await click("5");
  await tick(/Listening/);
  await tick(/Sentences/);
  await click("Start 5-question HSK 1 quiz");
  expect(location.pathname).toBe("/test/quiz");
  const address = new URLSearchParams(location.search);
  expect(address.get("level")).toBe("1");
  const ids = address.get("q")?.split(",") ?? [];
  expect(new Set(ids).size).toBe(5);
  const quiz = await quizOfLevel(1);
  const asked = new Set(
    ids.map((id) => quiz?.items.find((item) => item.itemId === id)?.skill),
  );
  expect(asked).toEqual(new Set(["reading", "pinyin"]));
});

test("the second tap of a double tap does not start", async () => {
  await open(1);
  fireEvent.click(await button(/^Start/), { detail: 2 });
  expect(location.pathname).toBe("/test");
});

test("the last ticked skill stays ticked", async () => {
  await open(1, "/test?skills=listening");
  await tick(/Listening/);
  expect(await pressed("Skills")).toEqual(["Listening"]);
});

test.each(["?skills=&n=7", "?skills=chars,nothing&n=ten"])(
  "picks that are not valid (%s) mean the usual ones",
  async (search) => {
    await open(1, `/test${search}`);
    expect(await pressed("Number of questions")).toEqual(["10"]);
    expect(await pressed("Skills")).toHaveLength(4);
  },
);

test("another level starts with every skill, and keeps the number", async () => {
  await open(2, "/test?n=20&skills=listening");
  await click("HSK level: HSK 2");
  await click("HSK 1");
  expect(await button("Start 20-question HSK 1 quiz")).toBeInTheDocument();
  expect(await pressed("Skills")).toHaveLength(4);
});

// Every level with content has questions, so the file is taken away here.
test.each([1, 2, 3])(
  "HSK %i with no questions has no Start button",
  async (level) => {
    vi.spyOn(files, "quizOfLevel").mockResolvedValue(null);
    await open(level);
    expect(
      await screen.findByText(
        `Questions for HSK ${String(level)} are coming later.`,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Start/ })).toBeNull();
  },
);

test("a locked level says how to unlock it", async () => {
  await open(1);
  shell.server.profiles.set(shell.me, {
    ...onboarded(),
    hsk_level: 1,
    highest_unlocked_level: 1,
  });
  shell.restart();
  await click("HSK level: HSK 1");
  await click(/HSK 2.*Locked/);
  expect(await screen.findByText(/to unlock HSK 2/)).toBeInTheDocument();
});

test.each([
  [1, "HSK Mock", "mock", "Coming later"],
  [3, "HSK Speaking", "speaking", "Coming later"],
  [
    1,
    "Speaking (3+)",
    "speaking",
    "There is no speaking test at HSK 1 and 2. See HSK Mock.",
  ],
  [
    2,
    "Speaking (3+)",
    "speaking",
    "There is no speaking test at HSK 1 and 2. See HSK Mock.",
  ],
])(
  "at HSK %i the %s tab says so, with nothing to tap",
  async (level, name, tab, text) => {
    await open(level);
    fireEvent.click(await screen.findByRole("tab", { name }));
    expect(location.search).toBe(`?tab=${tab}`);
    const panel = screen.getByRole("tabpanel");
    expect(panel).toHaveTextContent(text);
    expect(within(panel).queryByRole("button")).toBeNull();
    expect(within(panel).queryByRole("link")).toBeNull();
  },
);

test.each([
  [3, "HSK Speaking", "The speaking test at HSK 3"],
  [2, "Speaking (3+)", "There is no speaking test at HSK 1 and 2."],
])(
  "with the section open, at HSK %i the %s tab reads: %s",
  async (level, name, text) => {
    localStorage.setItem("open-sections", '["speaking"]');
    await open(level);
    fireEvent.click(await screen.findByRole("tab", { name }));
    expect(screen.getByRole("tabpanel")).toHaveTextContent(text);
  },
);

test("there are no cards before a quiz and without missed items", async () => {
  await open(1);
  await button(/^Start/);
  expect(screen.queryByRole("link")).toBeNull();
});

const result = (id: string, correct: number, total: number) => ({
  id,
  mode: "quiz" as const,
  level: 1,
  status: "final" as const,
  created_at: "2026-03-01T00:00:00+00:00",
  total_items: total,
  correct_items: correct,
  missed: [],
  skills: ["reading"],
  asked: null,
  length: null,
  delivery: null,
  form_id: null,
  sections: null,
  parts: null,
  total: null,
  passed: null,
  band: null,
});

test("the last quiz of the level is shown with its score", async () => {
  shell.server.results(shell.me).set("a", result("a", 2, 3));
  await open(1);
  const link = await screen.findByRole("link", { name: /Last HSK 1 quiz/ });
  // A browser reads a space after the score, whose tile is a box of its own.
  expect(link).toHaveAccessibleName(/^67% ?Last HSK 1 quiz 2 of 3 right$/);
  expect(link).toHaveAttribute("href", "/test/quiz/results?level=1");
});

test("Retest counts the level's listed questions that still exist", async () => {
  const list = shell.server.retests(shell.me);
  for (const item_id of [
    "hsk1-qq-order-mother",
    "hsk1-qq-reply-time",
    // A mock's item, one of a paper the app does not have, and another level's.
    "hsk1-mini-1/L1/1",
    "hsk1-full-9/L1/1",
    "hsk2-qq-anything",
  ])
    list.set(item_id, {
      item_id,
      level: Number(item_id[3]),
      added_at: "2026-03-01T00:00:00+00:00",
    });
  await open(1);
  await vi.waitFor(() => {
    expect(
      screen.getByRole("link", { name: /Retest missed/ }),
    ).toHaveAccessibleName("Retest missed 3 missed HSK 1 questions");
  });
});

test("picking changes the address in place, so that Back leaves the hub", async () => {
  await open(1);
  const entries = history.length;
  await click("5");
  await tick(/Listening/);
  fireEvent.click(screen.getByRole("tab", { name: "HSK Mock" }));
  fireEvent.click(screen.getByRole("tab", { name: "Quick Quiz" }));
  expect(history.length).toBe(entries);
  // The first tab is the hub's own address.
  expect(new URLSearchParams(location.search).has("tab")).toBe(false);
});

test("HSK 3 and above call the sentence questions by their other name", () => {
  expect(skillLabel("grammar", 2)).toBe("Sentences");
  expect(skillLabel("grammar", 3)).toBe("Grammar & Order");
});

test("Retest counts only what was listed at the level picked", async () => {
  const list = shell.server.retests(shell.me);
  for (const [item_id, level] of [
    ["hsk1-qq-order-mother", 1],
    ["hsk1-qq-reply-time", 2],
  ] as const)
    list.set(item_id, {
      item_id,
      level,
      added_at: "2026-03-01T00:00:00+00:00",
    });
  await open(1);
  await vi.waitFor(() => {
    expect(
      screen.getByRole("link", { name: /Retest missed/ }),
    ).toHaveAccessibleName("Retest missed 1 missed HSK 1 question");
  });
});

test("with fewer questions than asked, it says how many there are", async () => {
  const file = await quizOfLevel(1);
  vi.spyOn(files, "quizOfLevel").mockResolvedValue({
    stimuli: [],
    items: (file?.items ?? []).slice(0, 3),
  });
  await open(1);
  expect(
    await screen.findByText("There are only 3 questions for these skills."),
  ).toBeInTheDocument();
  expect(await button("Start 3-question HSK 1 quiz")).toBeInTheDocument();
});

test("two ticks before the screen is drawn again both count", async () => {
  await open(1);
  const listening = await chip(/Listening/);
  const sentences = await chip(/Sentences/);
  const five = await button("5");
  act(() => {
    listening.click();
    sentences.click();
    five.click();
  });
  expect(await pressed("Skills")).toEqual([
    "Reading & Vocab",
    "Pinyin & Tones",
  ]);
  expect(await pressed("Number of questions")).toEqual(["5"]);
});

test("Start takes the picks of the same moment", async () => {
  await open(1);
  const five = await button("5");
  const listening = await chip(/Listening/);
  const start = await button(/^Start/);
  act(() => {
    five.click();
    listening.click();
    start.click();
  });
  const ids = new URLSearchParams(location.search).get("q")?.split(",") ?? [];
  expect(ids).toHaveLength(5);
  const quiz = await quizOfLevel(1);
  for (const id of ids)
    expect(quiz?.items.find((item) => item.itemId === id)?.skill).not.toBe(
      "listening",
    );
});

test("the closed row names the skills that are on", async () => {
  await open(1);
  await tick(/Listening/);
  await tick(/Sentences/);
  await toggleSkills();
  expect(screen.queryByRole("group", { name: "Skills" })).toBeNull();
  expect(await row()).toHaveAccessibleName(
    "Skills · Reading & Vocab, Pinyin & Tones",
  );
});

// docs/test-me.md §1: the row is closed whenever the hub is shown anew.
test.each([
  [
    "a change of level",
    async () => {
      await click("HSK level: HSK 2");
      await click("HSK 1");
    },
  ],
  [
    "another tab and back",
    () => {
      fireEvent.click(screen.getByRole("tab", { name: "HSK Mock" }));
      fireEvent.click(screen.getByRole("tab", { name: "Quick Quiz" }));
      return Promise.resolve();
    },
  ],
])("the opened skills row is closed after %s", async (_, leaveAndReturn) => {
  await open(2);
  await toggleSkills();
  expect(await row()).toHaveAttribute("aria-expanded", "true");
  await leaveAndReturn();
  await vi.waitFor(async () => {
    expect(await row()).toHaveAttribute("aria-expanded", "false");
  });
});

test("the last quiz shown is the picked level's", async () => {
  shell.server.results(shell.me).set("b", { ...result("b", 3, 3), level: 2 });
  shell.server.results(shell.me).set("a", {
    ...result("a", 1, 3),
    created_at: "2026-02-01T00:00:00+00:00",
  });
  await open(1);
  const link = await screen.findByRole("link", { name: /Last HSK 1 quiz/ });
  expect(link).toHaveTextContent("1 of 3 right");
});

test.each([
  // At or above HSK 1's pass mark, 60%, and below it.
  [2, "#E3F4EB"],
  [1, "#FFF0E6"],
])("a score of %i in 3 has its colour", async (right, colour) => {
  shell.server.results(shell.me).set("a", result("a", right, 3));
  await open(1);
  const score = await screen.findByText(/%$/);
  expect(score.parentElement?.style.getPropertyValue("--tone-background")).toBe(
    colour,
  );
});

test("the retest card opens the level's retest", async () => {
  shell.server.retests(shell.me).set("hsk1-qq-order-mother", {
    item_id: "hsk1-qq-order-mother",
    level: 1,
    added_at: "2026-03-01T00:00:00+00:00",
  });
  await open(1);
  expect(
    await screen.findByRole("link", { name: /Retest missed/ }),
  ).toHaveAttribute(
    "href",
    "/test/quiz?level=1&retest=1&q=hsk1-qq-order-mother",
  );
});

test("only the ticked skills' questions are counted", async () => {
  const file = await quizOfLevel(1);
  const of = (skill: string, n: number) =>
    (file?.items ?? []).filter((item) => item.skill === skill).slice(0, n);
  vi.spyOn(files, "quizOfLevel").mockResolvedValue({
    stimuli: [],
    items: [...of("reading", 1), ...of("pinyin", 12)],
  });
  await open(1, "/test?skills=reading");
  expect(
    await screen.findByText("There is only 1 question for these skills."),
  ).toBeInTheDocument();
  expect(await button("Start 1-question HSK 1 quiz")).toBeInTheDocument();
  // As many as asked: nothing to say.
  await click(/Reading/);
  await click(/Pinyin/);
  await click(/Reading/);
  expect(await button("Start 10-question HSK 1 quiz")).toBeInTheDocument();
  expect(screen.queryByText(/only/)).toBeNull();
});

test("exactly as many questions as asked need no words", async () => {
  const file = await quizOfLevel(1);
  vi.spyOn(files, "quizOfLevel").mockResolvedValue({
    stimuli: [],
    items: (file?.items ?? []).slice(0, 5),
  });
  await open(1, "/test?n=5");
  await button("Start 5-question HSK 1 quiz");
  expect(screen.queryByText(/only/)).toBeNull();
});

test("a new level clears what was said about a locked one", async () => {
  await open(2);
  shell.server.profiles.set(shell.me, {
    ...onboarded(),
    hsk_level: 2,
    highest_unlocked_level: 2,
  });
  shell.restart();
  await click("HSK level: HSK 2");
  await click(/HSK 3.*Locked/);
  expect(await screen.findByText(/to unlock HSK 3/)).toBeInTheDocument();
  await click("HSK level: HSK 2");
  await click("HSK 1");
  expect(screen.queryByText(/to unlock HSK 3/)).toBeNull();
});

test("a question with no screen is neither offered nor counted", async () => {
  const file = await quizOfLevel(1);
  if (!file) throw new Error("no HSK 1 questions");
  // Every listening question, and all reading ones but three, with no screen.
  let reading = 0;
  vi.spyOn(files, "quizOfLevel").mockResolvedValue({
    ...file,
    items: file.items.map((item) =>
      item.skill === "listening" || (item.skill === "reading" && ++reading > 3)
        ? ({ ...item, options: [], prompt: {} } as unknown as typeof item)
        : item,
    ),
  });
  await open(1, "/test?skills=reading&n=20");
  expect(await skills()).toEqual([
    "Reading & Vocab",
    "Pinyin & Tones",
    "Sentences",
  ]);
  expect(await button("Start 3-question HSK 1 quiz")).toBeInTheDocument();
});

test.each([
  [1, "Speaking (3+)", true],
  [2, "Speaking (3+)", true],
  [3, "HSK Speaking", false],
])("at HSK %i the speaking tab is muted: %s", async (level, name, muted) => {
  await open(level);
  const tab = await screen.findByRole("tab", { name });
  expect(tab.getAttribute("data-muted")).toBe(String(muted));
});
